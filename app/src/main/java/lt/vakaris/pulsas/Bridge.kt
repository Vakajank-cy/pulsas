package lt.vakaris.pulsas

import android.app.ActivityManager
import android.app.AppOpsManager
import android.app.usage.StorageStatsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.hardware.Sensor
import android.hardware.SensorManager
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.BatteryManager
import android.os.Build
import android.os.Environment
import android.os.PowerManager
import android.os.Process
import android.os.StatFs
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.storage.StorageManager
import android.provider.Settings
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.Calendar

/** What the page can ask the phone. Every method returns JSON text (or true/false). Nothing is sent anywhere. */
class Bridge(private val act: MainActivity, private val web: WebView) {
    private val ctx: Context = act.applicationContext

    @JavascriptInterface
    fun info(): String = JSONObject().apply {
        put("platform", "android")
        put("device", device())
        put("battery", battery())
        put("storage", storage())
        put("memory", memory())
        put("cpu", cpu())
        put("thermal", thermal())
        put("display", display())
        put("net", JSONObject().put("type", network()))
        put("sensors", JSONArray((ctx.getSystemService(Context.SENSOR_SERVICE) as SensorManager).getSensorList(Sensor.TYPE_ALL).map { it.name }.distinct()))
    }.toString()

    private fun device() = JSONObject().apply {
        put("maker", Build.MANUFACTURER.replaceFirstChar { it.uppercase() })
        put("model", Build.MODEL)
        put("os", Build.VERSION.RELEASE)
        put("sdk", Build.VERSION.SDK_INT)
        if (Build.VERSION.SDK_INT >= 23) put("patch", Build.VERSION.SECURITY_PATCH)
        put("buildTime", Build.TIME)
        put("uptimeMs", SystemClock.elapsedRealtime())
    }

    private fun battery(): JSONObject {
        val o = JSONObject()
        val i = ctx.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED)) ?: return o
        val bm = ctx.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
        val level = i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
        val scale = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100)
        val pct = if (level >= 0 && scale > 0) level * 100 / scale else -1
        o.put("level", pct)
        o.put("status", when (i.getIntExtra(BatteryManager.EXTRA_STATUS, -1)) {
            BatteryManager.BATTERY_STATUS_CHARGING -> "charging"
            BatteryManager.BATTERY_STATUS_DISCHARGING -> "discharging"
            BatteryManager.BATTERY_STATUS_FULL -> "full"
            BatteryManager.BATTERY_STATUS_NOT_CHARGING -> "not"
            else -> "unknown"
        })
        o.put("plugged", when (i.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0)) {
            BatteryManager.BATTERY_PLUGGED_AC -> "ac"
            BatteryManager.BATTERY_PLUGGED_USB -> "usb"
            BatteryManager.BATTERY_PLUGGED_WIRELESS -> "wireless"
            8 -> "dock"
            else -> ""
        })
        o.put("health", when (i.getIntExtra(BatteryManager.EXTRA_HEALTH, 0)) {
            BatteryManager.BATTERY_HEALTH_GOOD -> "good"
            BatteryManager.BATTERY_HEALTH_OVERHEAT -> "overheat"
            BatteryManager.BATTERY_HEALTH_DEAD -> "dead"
            BatteryManager.BATTERY_HEALTH_OVER_VOLTAGE -> "overvoltage"
            BatteryManager.BATTERY_HEALTH_COLD -> "cold"
            BatteryManager.BATTERY_HEALTH_UNSPECIFIED_FAILURE -> "failure"
            else -> ""
        })
        val temp = i.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, Int.MIN_VALUE)
        if (temp != Int.MIN_VALUE) o.put("tempC", temp / 10.0)
        i.getIntExtra(BatteryManager.EXTRA_VOLTAGE, -1).takeIf { it > 0 }?.let { o.put("voltageMv", if (it < 100) it * 1000 else it) }
        o.put("tech", i.getStringExtra(BatteryManager.EXTRA_TECHNOLOGY) ?: "")
        i.getIntExtra("android.os.extra.CYCLE_COUNT", -1).takeIf { it >= 0 }?.let { o.put("cycles", it) }
        // current: µA on most phones (some report mA); positive = charging
        val now = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW)
        if (now != Int.MIN_VALUE && now != 0) o.put("currentMa", if (kotlin.math.abs(now) > 20000) now / 1000 else now)
        val design = designCapacity()
        if (design > 0) o.put("designMah", design)
        val counter = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER) // µAh left
        if (counter > 0 && pct > 0) {
            val full = counter / 1000.0 / (pct / 100.0)
            o.put("estFullMah", full.toInt())
            if (design > 0) {
                val h = full / design * 100
                if (h in 30.0..125.0) o.put("healthPct", h.toInt().coerceAtMost(100))
            }
        }
        o.put("lowPower", (ctx.getSystemService(Context.POWER_SERVICE) as PowerManager).isPowerSaveMode)
        return o
    }

    /** Factory capacity from the phone's power profile (hidden, so it may be missing). */
    private fun designCapacity(): Int = runCatching {
        val cls = Class.forName("com.android.internal.os.PowerProfile")
        val pp = cls.getConstructor(Context::class.java).newInstance(ctx)
        (cls.getMethod("getBatteryCapacity").invoke(pp) as Double).toInt()
    }.getOrDefault(0).takeIf { it in 500..20000 } ?: 0

    private fun storage(): JSONObject {
        val s = StatFs(Environment.getDataDirectory().path)
        return JSONObject().put("total", s.totalBytes).put("free", s.availableBytes)
    }

    private fun memory(): JSONObject {
        val am = ctx.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val mi = ActivityManager.MemoryInfo().also { am.getMemoryInfo(it) }
        return JSONObject().put("total", mi.totalMem).put("avail", mi.availMem).put("low", mi.lowMemory)
    }

    private fun cpu(): JSONObject {
        val cores = Runtime.getRuntime().availableProcessors()
        val mhz = JSONArray()
        for (c in 0 until cores) runCatching { File("/sys/devices/system/cpu/cpu$c/cpufreq/cpuinfo_max_freq").readText().trim().toLong() / 1000 }.getOrNull()?.let { mhz.put(it) }
        val name = if (Build.VERSION.SDK_INT >= 31) listOf(Build.SOC_MANUFACTURER, Build.SOC_MODEL).filter { it.isNotBlank() && it != Build.UNKNOWN }.joinToString(" ") else Build.HARDWARE
        return JSONObject().put("cores", cores).put("abi", Build.SUPPORTED_ABIS.firstOrNull() ?: "").put("name", name).put("maxMhz", mhz)
    }

    private fun thermal(): JSONObject {
        val o = JSONObject()
        if (Build.VERSION.SDK_INT >= 29) {
            val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
            o.put("status", pm.currentThermalStatus)
            if (Build.VERSION.SDK_INT >= 30) pm.getThermalHeadroom(0).takeIf { !it.isNaN() }?.let { o.put("headroom", it.toDouble()) }
        }
        return o
    }

    @Suppress("DEPRECATION")
    private fun display(): JSONObject {
        val wm = act.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        val d = wm.defaultDisplay
        val p = android.graphics.Point().also { d.getRealSize(it) }
        return JSONObject().put("w", p.x).put("h", p.y).put("dpi", act.resources.displayMetrics.densityDpi).put("hz", d.refreshRate.toDouble())
    }

    private fun network(): String {
        val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val c = cm.getNetworkCapabilities(cm.activeNetwork) ?: return "–"
        return when {
            c.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "Wi-Fi"
            c.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "Mobile"
            c.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "Ethernet"
            else -> "–"
        }
    }

    // ---------- usage (needs "Usage access") ----------
    private fun hasUsageAccess(): Boolean {
        val ops = ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        @Suppress("DEPRECATION")
        val mode = if (Build.VERSION.SDK_INT >= 29) ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
        else ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
        return mode == AppOpsManager.MODE_ALLOWED
    }

    @JavascriptInterface
    fun openUsageAccess() {
        act.runOnUiThread { runCatching { act.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) } }
    }

    private fun dayStart(daysAgo: Int): Long = Calendar.getInstance().apply {
        add(Calendar.DAY_OF_YEAR, -daysAgo); set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
    }.timeInMillis

    /** Foreground time per app between two moments, from the event log (more exact than daily buckets). */
    private fun foreground(usm: UsageStatsManager, from: Long, to: Long): Map<String, Long> {
        val out = HashMap<String, Long>()
        val open = HashMap<String, Long>()
        val ev = usm.queryEvents(from, to)
        val e = UsageEvents.Event()
        while (ev.hasNextEvent()) {
            ev.getNextEvent(e)
            @Suppress("DEPRECATION")
            when (e.eventType) {
                UsageEvents.Event.MOVE_TO_FOREGROUND -> open[e.packageName] = e.timeStamp
                UsageEvents.Event.MOVE_TO_BACKGROUND -> open.remove(e.packageName)?.let { out[e.packageName] = (out[e.packageName] ?: 0) + (e.timeStamp - it) }
            }
        }
        val now = minOf(to, System.currentTimeMillis())
        open.forEach { (p, t) -> out[p] = (out[p] ?: 0) + (now - t) }
        return out
    }

    @JavascriptInterface
    fun usage(): String {
        if (!hasUsageAccess()) return JSONObject().put("ok", false).toString()
        val usm = ctx.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val pm = ctx.packageManager
        val launcher = pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0).map { it.activityInfo.packageName }.toSet()
        val today = foreground(usm, dayStart(0), System.currentTimeMillis()).filterKeys { it in launcher }
        val apps = JSONArray()
        today.entries.sortedByDescending { it.value }.filter { it.value > 30_000 }.take(20).forEach { (p, ms) ->
            val name = runCatching { pm.getApplicationLabel(pm.getApplicationInfo(p, 0)).toString() }.getOrDefault(p)
            apps.put(JSONObject().put("pkg", p).put("name", name).put("ms", ms))
        }
        val week = JSONArray()
        for (d in 6 downTo 0) {
            val from = dayStart(d)
            val ms = foreground(usm, from, from + 86_400_000L).filterKeys { it in launcher }.values.sum()
            week.put(JSONObject().put("day", from).put("ms", ms))
        }
        var unlocks = 0
        if (Build.VERSION.SDK_INT >= 28) {
            val ev = usm.queryEvents(dayStart(0), System.currentTimeMillis())
            val e = UsageEvents.Event()
            while (ev.hasNextEvent()) { ev.getNextEvent(e); if (e.eventType == UsageEvents.Event.KEYGUARD_HIDDEN) unlocks++ }
        }
        return JSONObject().put("ok", true).put("todayMs", today.values.sum()).put("apps", apps).put("week", week).put("unlocks", if (Build.VERSION.SDK_INT >= 28) unlocks else JSONObject.NULL).toString()
    }

    @JavascriptInterface
    fun storageStats(): String {
        val o = JSONObject()
        val pm = ctx.packageManager
        o.put("appCount", pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0).map { it.activityInfo.packageName }.distinct().size)
        if (Build.VERSION.SDK_INT < 26 || !hasUsageAccess()) return o.put("ok", false).toString()
        return runCatching {
            val ssm = ctx.getSystemService(Context.STORAGE_STATS_SERVICE) as StorageStatsManager
            val s = ssm.queryStatsForUser(StorageManager.UUID_DEFAULT, Process.myUserHandle())
            o.put("ok", true).put("apps", s.appBytes).put("data", s.dataBytes).put("cache", s.cacheBytes).toString()
        }.getOrElse { o.put("ok", false).toString() }
    }

    // ---------- tests ----------
    @JavascriptInterface
    fun vibrate(ms: String) {
        val v = ctx.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
        val d = ms.toLongOrNull() ?: 500
        if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(d, VibrationEffect.DEFAULT_AMPLITUDE)) else @Suppress("DEPRECATION") v.vibrate(d)
    }

    @JavascriptInterface
    fun torch(on: String): Boolean = runCatching { setTorch(ctx, on == "true"); true }.getOrDefault(false)

    @JavascriptInterface
    fun keys(on: String) { act.catchKeys = on == "true" }

    @JavascriptInterface
    fun share(text: String) {
        act.runOnUiThread { act.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "Pulsas")) }
    }

    companion object {
        fun setTorch(ctx: Context, on: Boolean) {
            val cm = ctx.getSystemService(Context.CAMERA_SERVICE) as CameraManager
            val id = cm.cameraIdList.first { cm.getCameraCharacteristics(it).get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true }
            cm.setTorchMode(id, on)
        }
        fun torchOff(ctx: Context) = setTorch(ctx, false)
    }
}
