import SwiftUI
import UIKit
import WebKit

@main
struct EClockApp: App {
    var body: some Scene {
        WindowGroup {
            NativeClockView()
                .ignoresSafeArea()
        }
    }
}

@MainActor
private struct NativeClockView: UIViewRepresentable {
    @Environment(\.scenePhase) private var scenePhase

    func makeCoordinator() -> ClockCoordinator {
        ClockCoordinator()
    }

    func makeUIView(context: Context) -> WKWebView {
        let coordinator = context.coordinator
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.allowsInlineMediaPlayback = true
        configuration.setURLSchemeHandler(coordinator.webResources, forURLScheme: BundledWebHandler.scheme)
        let scripts = configuration.userContentController
        scripts.addUserScript(WKUserScript(
            source: ClockCoordinator.metadataScript(),
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        ))
        scripts.addScriptMessageHandler(coordinator.location, contentWorld: .page, name: LocationBridge.name)

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = coordinator
        webView.uiDelegate = coordinator
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        coordinator.load(webView)
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        if scenePhase == .active, context.coordinator.needsReload {
            context.coordinator.load(webView)
        }
    }

    static func dismantleUIView(_ webView: WKWebView, coordinator: ClockCoordinator) {
        webView.stopLoading()
        coordinator.location.cancel()
        webView.configuration.userContentController.removeScriptMessageHandler(
            forName: LocationBridge.name, contentWorld: .page
        )
        webView.navigationDelegate = nil
        webView.uiDelegate = nil
    }
}

@MainActor
private final class ClockCoordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
    let location = LocationBridge()
    let webResources = BundledWebHandler(root: Bundle.main.bundleURL.appendingPathComponent("app", isDirectory: true))
    private(set) var needsReload = false

    func load(_ webView: WKWebView) {
        needsReload = false
        webView.load(URLRequest(url: BundledWebHandler.startURL, cachePolicy: .reloadIgnoringLocalCacheData))
    }

    static func metadataScript() -> String {
        let metadata = [
            "version": Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "",
            "build": Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "",
        ]
        guard let payload = try? JSONSerialization.data(withJSONObject: metadata),
              let json = String(data: payload, encoding: .utf8) else { return "" }
        return """
        Object.defineProperty(window, "eClockNative", {
          value: Object.freeze(\(json)), configurable: false, writable: false
        });
        """
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        guard let target = navigationAction.targetFrame else {
            // The UI delegate is the sole handler for links requesting a new window.
            let supported = BundledWebHandler.owns(url) || url.scheme?.lowercased() == "https"
            decisionHandler(navigationAction.navigationType == .linkActivated && supported ? .allow : .cancel)
            return
        }
        guard target.isMainFrame else {
            decisionHandler(.cancel)
            return
        }
        if BundledWebHandler.owns(url) {
            decisionHandler(.allow)
            return
        }

        decisionHandler(.cancel)
        if navigationAction.navigationType == .linkActivated, url.scheme?.lowercased() == "https" {
            UIApplication.shared.open(url)
        }
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        guard navigationAction.targetFrame == nil, navigationAction.navigationType == .linkActivated,
              let url = navigationAction.request.url else { return nil }
        if BundledWebHandler.owns(url) {
            webView.load(navigationAction.request)
        } else if url.scheme?.lowercased() == "https" {
            UIApplication.shared.open(url)
        }
        return nil
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        location.cancel()
        if UIApplication.shared.applicationState == .active {
            load(webView)
        } else {
            needsReload = true
        }
    }

    #if DEBUG
    private let smokeRequested = ProcessInfo.processInfo.arguments.contains("--eclock-ci-smoke")
    private var smokeStarted = false

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard smokeRequested, !smokeStarted, BundledWebHandler.owns(webView.url) else { return }
        smokeStarted = true

        webView.callAsyncJavaScript(Self.smokeScript, arguments: [:], in: nil, in: .page) { result in
            switch result {
            case let .success(value):
                let report = value as? [String: Any] ?? ["ok": false, "error": "Invalid WebKit smoke result"]
                Self.writeSmokeReport(report)
            case let .failure(error):
                Self.writeSmokeReport(["ok": false, "error": error.localizedDescription])
            }
        }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
                 withError error: Error) {
        reportNavigationFailure(error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        reportNavigationFailure(error)
    }

    private func reportNavigationFailure(_ error: Error) {
        guard smokeRequested, !smokeStarted else { return }
        smokeStarted = true
        Self.writeSmokeReport(["ok": false, "error": error.localizedDescription])
    }

    private static func writeSmokeReport(_ value: [String: Any]) {
        guard let directory = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else {
            return
        }
        do {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            let data = try JSONSerialization.data(withJSONObject: value, options: [.prettyPrinted, .sortedKeys])
            try data.write(to: directory.appendingPathComponent("eclock-smoke.json"), options: .atomic)
        } catch {
            NSLog("Could not write the WebKit smoke report: %@", error.localizedDescription)
        }
    }

    private static let smokeScript = #"""
    const origin = location.protocol + "//" + location.host;
    const webKitOrigin = location.origin;
    try {
      if (origin !== "eclock://app") throw new Error("Wrong bundled origin");
      const readClock = () => document.getElementById("clock-value")?.textContent.trim() ?? "";
      let clockValue = readClock();
      for (let attempt = 0; attempt < 50 && !/\p{Nd}/u.test(clockValue); attempt++) {
        await new Promise(resolve => setTimeout(resolve, 100));
        clockValue = readClock();
      }
      if (!/\p{Nd}/u.test(clockValue)) throw new Error("The clock did not render");

      const { version, build } = window.eClockNative ?? {};
      const versionLabel = document.getElementById("app-version-number")?.textContent.trim();
      if (!version || !build || versionLabel !== `${version} (${build})`) {
        throw new Error("The native app version did not render");
      }

      const paths = ["./js/main.js", "./css/clock.css", "./assets/audio/adhan.mp3"];
      const expectedTypes = ["text/javascript", "text/css", "audio/mpeg"];
      const fetched = await Promise.all(paths.map(async (path, index) => {
        const response = await fetch(path);
        if (!response.ok || !response.headers.get("content-type")?.includes(expectedTypes[index])
            || !(await response.arrayBuffer()).byteLength) throw new Error("Could not load " + path);
        return path;
      }));

      const storageKey = "__eclock_ci_probe";
      const previous = localStorage.getItem(storageKey);
      try {
        localStorage.setItem(storageKey, "check");
        if (localStorage.getItem(storageKey) !== "check") throw new Error("localStorage did not round-trip");
      } finally {
        if (previous === null) localStorage.removeItem(storageKey);
        else localStorage.setItem(storageKey, previous);
      }

      const { createAdhanFileStore } = await import("./js/prayer/adhan-file-store.js");
      const recordings = createAdhanFileStore(indexedDB);
      try {
        await recordings.write(storageKey, "regular", new Blob(["check"], { type: "audio/mpeg" }));
        const { regular } = await recordings.read(storageKey);
        if (!regular || await regular.text() !== "check") throw new Error("IndexedDB Blob did not round-trip");
      } finally {
        await recordings.write(storageKey, "regular", null);
      }

      return {
        ok: true, clockValue, version, build, origin, webKitOrigin, fetched,
        locale: document.documentElement.lang, localStorage: true, indexedDB: true
      };
    } catch (error) {
      return { ok: false, origin, webKitOrigin, error: String(error) };
    }
    """#
    #endif
}
