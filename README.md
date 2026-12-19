<p align="center"><img src="assets/icon.png" width="120" alt="Pulsas icon"></p>

<h1 align="center">Pulsas</h1>

<p align="center"><b>A health check for your phone.</b><br>
Battery wear, storage, memory, heat, how much you use the phone, and tests for every part.<br>
In Lithuanian, English and Russian. Free and open source. <b>No internet permission: nothing leaves your phone.</b></p>

<p align="center">
  <img src="docs/overview.png" width="250" alt="Overview with health score">
  <img src="docs/battery.png" width="250" alt="Battery health">
  <img src="docs/usage.png" width="250" alt="Screen time">
</p>

## What it does

1. **Health score (0–100)** for the whole phone, from the battery, storage, memory, heat, time since the last restart and the age of the security update.
2. **"Worth doing" list**: restart the phone, free up space, battery is worn, old security update, phone is hot, too much screen time.
3. **Battery condition**: estimated capacity now compared with the factory capacity (Android), so you see how worn it is.
4. **Charge cycles** (Android 14 and newer), temperature, voltage, technology and the system's own battery status.
5. **Live current in mA** while charging or using the phone, so you can compare chargers and cables.
6. **Charge history** and **capacity history** over time.
7. **Storage**: used and free, and how much apps, their data and cache take.
8. **Memory (RAM)**: total, used and free.
9. **Screen time today** and **unlocks** (Android, with Usage access).
10. **Most used apps today** and **screen time this week**.
11. **Screen test**: full-screen colours to find dead or stuck pixels.
12. **Touch test**: swipe over every cell to find dead areas of the touchscreen.
13. **Multi-touch test**: how many fingers the screen sees at once.
14. **Speaker test** (left, right, both) and **microphone test** with a live level meter.
15. **Vibration**, **flashlight**, **motion sensor** (tilt ball) and **volume button** tests, with "Works" / "Broken" results saved.
16. **Device info**: model, Android/iOS version, security update, processor, cores, screen size and refresh rate, network, every sensor.
17. **Copy or share a report**, for example when selling or repairing a phone.
18. **Battery tips** and a **dark mode** that follows the phone.

The battery capacity is an estimate from numbers the phone reports and is most accurate when the battery is nearly full. iPhones do not let apps read battery health: see Settings → Battery → Battery Health.

## Download

| Device | File |
| --- | --- |
| Android 7 or newer | `Pulsas.apk` |
| iPhone (iOS 15+) | `Pulsas.ipa` (install with AltStore or Sideloadly) |
| Any browser (only part of the data) | `Pulsas.html` or [vakajank-cy.github.io/pulsas](https://vakajank-cy.github.io/pulsas/) |

All files are on the [latest release](https://github.com/Vakajank-cy/pulsas/releases/latest) and in [my App Store](https://vakajank-cy.github.io/vakajank-cy-github-io/store/).

For screen time and app sizes on Android, Pulsas asks for **Usage access** (Settings opens; turn on Pulsas). This data stays on the phone.

## How it works

- `web/` is the app's screen (HTML and JavaScript), shared by Android, iPhone and the browser.
- `app/` is the Android app (Kotlin). A small bridge (`Bridge.kt`) reads the battery (BatteryManager, power profile), storage, memory, heat, usage stats and controls the flashlight and vibration.
- `ios/` is the iPhone app (Swift, WKWebView) built with XcodeGen. iOS allows battery level and state, storage, memory, heat state and uptime.
- GitHub Actions builds the APK, the IPA and the browser version for every release.

```bash
./gradlew assembleDebug                      # Android
cd ios && xcodegen generate && open Pulsas.xcodeproj   # iPhone (on a Mac)
```

## Lietuviškai

**Pulsas** – telefono sveikatos patikra: baterijos susidėvėjimas, atmintis, įkaitimas, kiek naudojamas telefonas (ekrano laikas, programos), ekrano, lietimo, garsiakalbio, mikrofono, vibracijos, žibintuvėlio, jutiklių ir mygtukų testai. Programa neturi interneto leidimo – niekas niekur nesiunčiama.

## License

[MIT](LICENSE) © 2026 Vakaris Jonas Jankauskas
