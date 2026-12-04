import SwiftUI
import UIKit
import WebKit

@main
@MainActor
struct EClockApp: App {
    #if DEBUG
    init() {
        SmokeTrace.mark("app-init smoke=\(SmokeTrace.requested)")
    }
    #endif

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
        #if DEBUG
        let index = Bundle.main.bundleURL.appendingPathComponent("app/index.html")
        SmokeTrace.mark("load bundled-index=\(FileManager.default.fileExists(atPath: index.path))")
        startSmokeWatchdog()
        #endif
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
        let isBundled = BundledWebHandler.owns(url)
        #if DEBUG
        if SmokeTrace.requested {
            let target = navigationAction.targetFrame.map { $0.isMainFrame ? "main" : "subframe" } ?? "none"
            SmokeTrace.mark("policy bundled=\(isBundled) type=\(navigationAction.navigationType.rawValue) target=\(target)")
        }
        #endif
        if isBundled {
            decisionHandler(navigationAction.targetFrame?.isMainFrame == false ? .cancel : .allow)
            return
        }
        guard let target = navigationAction.targetFrame else {
            // The UI delegate is the sole handler for links requesting a new window.
            let isExternalLink = navigationAction.navigationType == .linkActivated && url.scheme?.lowercased() == "https"
            decisionHandler(isExternalLink ? .allow : .cancel)
            return
        }
        guard target.isMainFrame else {
            decisionHandler(.cancel)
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
        #if DEBUG
        if SmokeTrace.requested {
            SmokeTrace.mark("content-process-terminated")
            finishSmoke(["ok": false, "error": "WebKit content process terminated"])
        }
        #endif
        location.cancel()
        if UIApplication.shared.applicationState == .active {
            load(webView)
        } else {
            needsReload = true
        }
    }

    #if DEBUG
    private var smokeStarted = false
    private var smokeFinished = false
    private var smokeWatchdog: Task<Void, Never>?

    private func startSmokeWatchdog() {
        guard SmokeTrace.requested, !smokeFinished, smokeWatchdog == nil else { return }
        smokeWatchdog = Task { @MainActor [weak self] in
            try? await Task.sleep(for: .seconds(30))
            guard !Task.isCancelled else { return }
            self?.finishSmoke(["ok": false, "error": "Native smoke watchdog expired"])
        }
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        if SmokeTrace.requested {
            SmokeTrace.mark("did-commit bundled=\(BundledWebHandler.owns(webView.url))")
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard SmokeTrace.requested, !smokeFinished else { return }
        let isBundled = BundledWebHandler.owns(webView.url)
        SmokeTrace.mark("did-finish bundled=\(isBundled)")
        guard !smokeStarted, isBundled else { return }
        smokeStarted = true
        SmokeTrace.mark("before-js")

        webView.callAsyncJavaScript(Self.smokeScript, arguments: [:], in: nil, in: .page) { [weak self] result in
            let report: [String: Any]
            switch result {
            case let .success(value):
                report = value as? [String: Any] ?? ["ok": false, "error": "Invalid WebKit smoke result"]
            case let .failure(error):
                report = ["ok": false, "error": error.localizedDescription]
            }
            Task { @MainActor in
                self?.finishSmoke(report)
            }
        }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
                 withError error: Error) {
        reportNavigationFailure("did-fail-provisional", error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        reportNavigationFailure("did-fail", error)
    }

    private func reportNavigationFailure(_ stage: String, _ error: Error) {
        guard SmokeTrace.requested else { return }
        let failure = error as NSError
        SmokeTrace.mark("\(stage) domain=\(failure.domain) code=\(failure.code)")
        finishSmoke(["ok": false, "error": error.localizedDescription])
    }

    private func finishSmoke(_ value: [String: Any]) {
        guard !smokeFinished else { return }
        smokeFinished = true
        smokeWatchdog?.cancel()
        smokeWatchdog = nil
        var report = value
        report["nativeStage"] = SmokeTrace.lastStage
        do {
            let data = try JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted, .sortedKeys])
            try SmokeTrace.write(data, name: "eclock-smoke.json")
            SmokeTrace.mark("report-written ok=\(value["ok"] as? Bool == true)")
        } catch {
            SmokeTrace.mark("report-write-failed")
            NSLog("Could not write the WebKit smoke report: %@", error.localizedDescription)
        }
    }

    private static let smokeScript = #"""
    const origin = location.protocol + "//" + location.host;
    const webKitOrigin = location.origin;
    let phase = "origin";
    const bounded = (promise, duration = 5000) => {
      const taskPhase = phase;
      let timeout;
      const deadline = new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error(taskPhase + " timed out")), duration);
      });
      return Promise.race([promise, deadline]).finally(() => clearTimeout(timeout));
    };
    try {
      if (origin !== "eclock://app") throw new Error("Wrong bundled origin");
      phase = "clock";
      const readClock = () => document.getElementById("clock-value")?.textContent.trim() ?? "";
      let clockValue = readClock();
      for (let attempt = 0; attempt < 50 && !/\p{Nd}/u.test(clockValue); attempt++) {
        await new Promise(resolve => setTimeout(resolve, 100));
        clockValue = readClock();
      }
      if (!/\p{Nd}/u.test(clockValue)) throw new Error("The clock did not render");

      phase = "metadata";
      const { version, build } = window.eClockNative ?? {};
      const versionLabel = document.getElementById("app-version-number")?.textContent.trim();
      if (!version || !build || versionLabel !== `${version} (${build})`) {
        throw new Error("The native app version did not render");
      }

      phase = "assets";
      const paths = ["./js/main.js", "./css/clock.css", "./assets/audio/adhan.mp3"];
      const expectedTypes = ["text/javascript", "text/css", "audio/mpeg"];
      const fetched = await bounded(Promise.all(paths.map(async (path, index) => {
        const response = await fetch(new URL(path, location.href));
        if (!response.ok || !response.headers.get("content-type")?.includes(expectedTypes[index])
            || !(await response.arrayBuffer()).byteLength) throw new Error("Could not load " + path);
        return path;
      })));

      phase = "local-storage";
      const storageKey = "__eclock_ci_probe";
      const previous = localStorage.getItem(storageKey);
      try {
        localStorage.setItem(storageKey, "check");
        if (localStorage.getItem(storageKey) !== "check") throw new Error("localStorage did not round-trip");
      } finally {
        if (previous === null) localStorage.removeItem(storageKey);
        else localStorage.setItem(storageKey, previous);
      }

      phase = "file-store-module";
      const moduleURL = new URL("./js/prayer/adhan-file-store.js", location.href).href;
      const { createAdhanFileStore } = await bounded(import(moduleURL));
      phase = "indexed-db";
      await bounded((async () => {
        const recordings = createAdhanFileStore(indexedDB);
        try {
          await recordings.write(storageKey, "regular", new Blob(["check"], { type: "audio/mpeg" }));
          const { regular } = await recordings.read(storageKey);
          if (!regular || await regular.text() !== "check") throw new Error("IndexedDB Blob did not round-trip");
        } finally {
          await recordings.write(storageKey, "regular", null);
        }
      })());

      return {
        ok: true, phase: "complete", clockValue, version, build, origin, webKitOrigin, fetched,
        locale: document.documentElement.lang, localStorage: true, indexedDB: true
      };
    } catch (error) {
      return { ok: false, phase, origin, webKitOrigin, error: String(error) };
    }
    """#
    #endif
}

#if DEBUG
@MainActor
private enum SmokeTrace {
    static let requested = ProcessInfo.processInfo.arguments.contains("--eclock-ci-smoke")
        || ProcessInfo.processInfo.environment["ECLOCK_SMOKE"] == "1"
    private static var stages: [String] = []
    static var lastStage: String? { stages.last }

    static func mark(_ stage: String) {
        stages.append(stage)
        do {
            try write(Data((stages.joined(separator: "\n") + "\n").utf8), name: "eclock-smoke-stage.txt")
        } catch {
            NSLog("Could not write the WebKit smoke stage: %@", error.localizedDescription)
        }
    }

    static func write(_ data: Data, name: String) throws {
        let directory = try FileManager.default.url(
            for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: true
        )
        try data.write(to: directory.appendingPathComponent(name), options: .atomic)
    }
}
#endif
