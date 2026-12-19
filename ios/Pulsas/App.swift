import AVFoundation
import AudioToolbox
import SwiftUI
import UIKit
import WebKit

// Pulsas for iPhone: the shared Pulsas page in a web view, with a small bridge for the numbers iOS allows apps to read.

@main
struct PulsasApp: App {
    var body: some Scene {
        WindowGroup { PulsasView().ignoresSafeArea(.container, edges: .bottom).background(Color(UIColor.systemGroupedBackground)) }
    }
}

struct PulsasView: UIViewRepresentable {
    func makeCoordinator() -> Bridge { Bridge() }

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        cfg.userContentController.add(context.coordinator, name: "pulsas")
        let web = WKWebView(frame: .zero, configuration: cfg)
        web.isOpaque = false
        web.backgroundColor = .clear
        web.uiDelegate = context.coordinator
        context.coordinator.web = web
        if let url = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web") {
            web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

final class Bridge: NSObject, WKScriptMessageHandler, WKUIDelegate {
    weak var web: WKWebView?

    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let id = body["id"] as? Int, let cmd = body["cmd"] as? String else { return }
        let arg = body["arg"] as? String
        var result: Any = NSNull()
        switch cmd {
        case "info": result = info()
        case "vibrate": AudioServicesPlaySystemSound(kSystemSoundID_Vibrate); result = true
        case "torch": result = torch(arg == "true")
        case "share": share(arg ?? ""); result = true
        default: break
        }
        reply(id, result)
    }

    private func reply(_ id: Int, _ value: Any) {
        let data = (try? JSONSerialization.data(withJSONObject: ["v": value])) ?? Data("{\"v\":null}".utf8)
        let json = String(data: data, encoding: .utf8) ?? "{\"v\":null}"
        web?.evaluateJavaScript("window.__pulsas(\(id), (\(json)).v)", completionHandler: nil)
    }

    // microphone test inside the page
    @available(iOS 15.0, *)
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(.grant)
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        topController()?.present(a, animated: true)
    }

    private func info() -> [String: Any] {
        let dev = UIDevice.current
        dev.isBatteryMonitoringEnabled = true
        var sys = utsname()
        uname(&sys)
        let ident = withUnsafePointer(to: &sys.machine) { $0.withMemoryRebound(to: CChar.self, capacity: 1) { String(cString: $0) } }
        let pi = ProcessInfo.processInfo
        var battery: [String: Any] = ["lowPower": pi.isLowPowerModeEnabled]
        if dev.batteryLevel >= 0 { battery["level"] = Int((dev.batteryLevel * 100).rounded()) }
        battery["status"] = [UIDevice.BatteryState.charging: "charging", .unplugged: "discharging", .full: "full"][dev.batteryState] ?? "unknown"
        var storage: [String: Any] = [:]
        if let v = try? URL(fileURLWithPath: NSHomeDirectory()).resourceValues(forKeys: [.volumeTotalCapacityKey, .volumeAvailableCapacityForImportantUsageKey]) {
            if let t = v.volumeTotalCapacity { storage["total"] = t }
            if let f = v.volumeAvailableCapacityForImportantUsage { storage["free"] = f }
        }
        let thermal: Int = {
            switch pi.thermalState { case .nominal: return 0; case .fair: return 1; case .serious: return 3; case .critical: return 5; @unknown default: return 0 }
        }()
        let screen = UIScreen.main
        return [
            "platform": "ios",
            "device": ["maker": "Apple", "model": "\(dev.model) (\(ident))", "os": dev.systemVersion, "uptimeMs": Int(pi.systemUptime * 1000)],
            "battery": battery,
            "storage": storage,
            "memory": ["total": pi.physicalMemory],
            "cpu": ["cores": pi.activeProcessorCount, "abi": "arm64", "name": ident],
            "thermal": ["status": thermal],
            "display": ["w": Int(screen.nativeBounds.width), "h": Int(screen.nativeBounds.height), "hz": screen.maximumFramesPerSecond],
        ]
    }

    private func torch(_ on: Bool) -> Bool {
        guard let d = AVCaptureDevice.default(for: .video), d.hasTorch else { return false }
        do { try d.lockForConfiguration(); d.torchMode = on ? .on : .off; d.unlockForConfiguration(); return true } catch { return false }
    }

    private func share(_ text: String) {
        let vc = UIActivityViewController(activityItems: [text], applicationActivities: nil)
        topController()?.present(vc, animated: true)
    }

    private func topController() -> UIViewController? {
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
        var top = scene?.windows.first(where: { $0.isKeyWindow })?.rootViewController
        while let p = top?.presentedViewController { top = p }
        return top
    }
}
