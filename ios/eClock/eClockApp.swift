import SwiftUI
import UIKit
import WebKit

@main
@MainActor
struct EClockApp: App {
    init() {
        AlarmBridge.shared.installNotificationDelegate()
        #if DEBUG
        SmokeTrace.mark("app-init smoke=\(SmokeTrace.requested)")
        #endif
    }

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
        scripts.addScriptMessageHandler(AlarmBridge.shared, contentWorld: .page, name: AlarmBridge.name)
        scripts.addScriptMessageHandler(AdhanBridge.shared, contentWorld: .page, name: AdhanBridge.name)
        scripts.addScriptMessageHandler(coordinator.appLock, contentWorld: .page, name: AppLockBridge.name)
        scripts.add(coordinator.clockTick, contentWorld: .page, name: ClockTickBridge.name)
        #if DEBUG
        if SmokeTrace.requested { scripts.add(SmokeTrace.shared, contentWorld: .page, name: SmokeTrace.name) }
        #endif

        let webView = ClockWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = coordinator
        webView.uiDelegate = coordinator
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = false
        coordinator.appLock.attach(to: webView)
        webView.onWindowChange = { [weak coordinator] webView in
            coordinator?.foregroundDisplay.attach(to: webView.window?.windowScene)
            AdhanBridge.shared.updateScheduledScene(in: webView)
            coordinator?.publishBrightness(in: webView)
        }
        coordinator.observeBrightness(in: webView)
        coordinator.observeGuidedAccess(in: webView)
        coordinator.load(webView)
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        context.coordinator.updateScene(phase: scenePhase, in: webView)
    }

    static func dismantleUIView(_ webView: WKWebView, coordinator: ClockCoordinator) {
        coordinator.foregroundDisplay.detach()
        coordinator.stopObservingBrightness()
        coordinator.stopObservingGuidedAccess()
        coordinator.appLock.detach()
        coordinator.clockTick.releaseSound()
        (webView as? ClockWebView)?.onWindowChange = nil
        webView.stopLoading()
        coordinator.location.cancel()
        AlarmBridge.shared.stopPlayback(in: webView)
        AdhanBridge.shared.stopPlayback(in: webView)
        AdhanBridge.shared.clearScheduled(in: webView)
        #if DEBUG
        webView.configuration.userContentController.removeScriptMessageHandler(forName: SmokeTrace.name, contentWorld: .page)
        #endif
        webView.configuration.userContentController.removeScriptMessageHandler(
            forName: LocationBridge.name, contentWorld: .page
        )
        webView.configuration.userContentController.removeScriptMessageHandler(
            forName: AlarmBridge.name, contentWorld: .page
        )
        webView.configuration.userContentController.removeScriptMessageHandler(
            forName: AdhanBridge.name, contentWorld: .page
        )
        webView.configuration.userContentController.removeScriptMessageHandler(
            forName: AppLockBridge.name, contentWorld: .page
        )
        webView.configuration.userContentController.removeScriptMessageHandler(
            forName: ClockTickBridge.name, contentWorld: .page
        )
        webView.navigationDelegate = nil
        webView.uiDelegate = nil
    }
}

@MainActor
private final class ForegroundDisplay: NSObject {
    private weak var scene: UIWindowScene?

    func attach(to windowScene: UIWindowScene?) {
        guard scene !== windowScene else { return }
        detach()
        guard let windowScene else { return }
        scene = windowScene

        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(sceneEnteredForeground(_:)),
                           name: UIScene.willEnterForegroundNotification, object: windowScene)
        center.addObserver(self, selector: #selector(sceneEnteredForeground(_:)),
                           name: UIScene.didActivateNotification, object: windowScene)
        center.addObserver(self, selector: #selector(enteredBackground(_:)),
                           name: UIScene.didEnterBackgroundNotification, object: windowScene)
        center.addObserver(self, selector: #selector(sceneDisconnected(_:)),
                           name: UIScene.didDisconnectNotification, object: windowScene)
        center.addObserver(self, selector: #selector(applicationActivated(_:)),
                           name: UIApplication.didBecomeActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(enteredBackground(_:)),
                           name: UIApplication.didEnterBackgroundNotification, object: nil)
        holdIfSceneIsVisible()
    }

    func detach() {
        NotificationCenter.default.removeObserver(self)
        scene = nil
        setHold(false)
    }

    @objc private func sceneEnteredForeground(_ notification: Notification) {
        setHold(true)
    }

    @objc private func applicationActivated(_ notification: Notification) {
        holdIfSceneIsVisible()
    }

    @objc private func enteredBackground(_ notification: Notification) {
        setHold(false)
    }

    @objc private func sceneDisconnected(_ notification: Notification) {
        detach()
    }

    private func holdIfSceneIsVisible() {
        // A scene can lose focus temporarily while its display remains in the foreground.
        if let scene, scene.activationState == .foregroundActive || scene.activationState == .foregroundInactive {
            setHold(true)
        }
    }

    private func setHold(_ holdsAwake: Bool) {
        IdleTimerPolicy.update(owner: ObjectIdentifier(self), holdsAwake: holdsAwake)
    }
}

@MainActor
private enum IdleTimerPolicy {
    private static var owners: Set<ObjectIdentifier> = []
    private static var previousSetting = false

    // The idle timer is app-wide, so one scene releasing it must leave other active scenes alone.
    static func update(owner: ObjectIdentifier, holdsAwake: Bool) {
        if holdsAwake {
            if owners.insert(owner).inserted, owners.count == 1 {
                previousSetting = UIApplication.shared.isIdleTimerDisabled
            }
            UIApplication.shared.isIdleTimerDisabled = true
        } else if owners.remove(owner) != nil, owners.isEmpty {
            UIApplication.shared.isIdleTimerDisabled = previousSetting
        }
    }
}

@MainActor
private final class ClockWebView: WKWebView {
    var onWindowChange: ((WKWebView) -> Void)?
    private var lastPublishedOrientation: String?

    override func didMoveToWindow() {
        super.didMoveToWindow()
        onWindowChange?(self)
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        publishDisplayOrientation()
    }

    func publishDisplayOrientation(force: Bool = false) {
        guard bounds.width > 0, bounds.height > 0, BundledWebHandler.owns(url) else { return }
        let orientation = bounds.width > bounds.height ? "landscape" : "portrait"
        guard force || orientation != lastPublishedOrientation else { return }
        lastPublishedOrientation = orientation
        evaluateJavaScript("""
        window.eClockViewportOrientation = '\(orientation)';
        window.dispatchEvent(new Event('eclockviewportorientation'));
        """)
    }
}

@MainActor
private final class ClockCoordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
    let location = LocationBridge()
    let appLock = AppLockBridge()
    let clockTick = ClockTickBridge()
    let foregroundDisplay = ForegroundDisplay()
    let webResources = BundledWebHandler(root: Bundle.main.bundleURL.appendingPathComponent("app", isDirectory: true))
    private var needsReload = false
    private var sceneIsActive = false
    private var brightnessObserver: NSObjectProtocol?
    private var brightnessDocumentReady = false
    private var lastPublishedBrightness: Double?
    private var guidedAccessObserver: NSObjectProtocol?

    func observeGuidedAccess(in webView: WKWebView) {
        guidedAccessObserver = NotificationCenter.default.addObserver(
            forName: UIAccessibility.guidedAccessStatusDidChangeNotification,
            object: nil,
            queue: .main
        ) { [weak self, weak webView] _ in
            Task { @MainActor in
                guard let webView else { return }
                self?.publishGuidedAccess(in: webView)
            }
        }
    }

    func stopObservingGuidedAccess() {
        if let guidedAccessObserver {
            NotificationCenter.default.removeObserver(guidedAccessObserver)
            self.guidedAccessObserver = nil
        }
    }

    func publishGuidedAccess(in webView: WKWebView) {
        guard BundledWebHandler.owns(webView.url) else { return }
        let active = UIAccessibility.isGuidedAccessEnabled
        webView.evaluateJavaScript("""
        window.dispatchEvent(new CustomEvent("eclockguidedaccesschange", { detail: { active: \(active) } }));
        """, completionHandler: nil)
    }

    func observeBrightness(in webView: WKWebView) {
        brightnessObserver = NotificationCenter.default.addObserver(
            forName: UIScreen.brightnessDidChangeNotification,
            object: nil,
            queue: .main
        ) { [weak self, weak webView] _ in
            Task { @MainActor in
                guard let webView else { return }
                self?.publishBrightness(in: webView)
            }
        }
    }

    func stopObservingBrightness() {
        if let brightnessObserver {
            NotificationCenter.default.removeObserver(brightnessObserver)
            self.brightnessObserver = nil
        }
        brightnessDocumentReady = false
    }

    func updateScene(phase: ScenePhase, in webView: WKWebView) {
        let wasActive = sceneIsActive
        sceneIsActive = phase == .active
        appLock.sceneChanged(active: sceneIsActive, background: phase == .background)
        if !sceneIsActive { clockTick.releaseSound() }
        foregroundDisplay.attach(to: webView.window?.windowScene)
        AdhanBridge.shared.updateScheduledScene(in: webView)
        if phase == .background {
            AlarmBridge.shared.stopPlayback(in: webView)
            AdhanBridge.shared.stopPlayback(in: webView)
        }
        guard sceneIsActive else { return }
        if needsReload {
            load(webView)
        } else if !wasActive {
            publishBrightness(in: webView, force: true)
            publishGuidedAccess(in: webView)
            if BundledWebHandler.owns(webView.url) {
                webView.evaluateJavaScript("window.dispatchEvent(new Event('eclockforegroundactive'));", completionHandler: nil)
            }
        }
    }

    func publishBrightness(in webView: WKWebView, force: Bool = false) {
        guard brightnessDocumentReady, BundledWebHandler.owns(webView.url),
              webView.window?.windowScene?.activationState != .background else { return }
        var brightness: Double?
        // UIKit supports brightness only for the built-in screen.
        if let screen = webView.window?.windowScene?.screen, screen === UIScreen.main {
            let reading = Double(screen.brightness)
            if (0...1).contains(reading) {
                brightness = reading
            }
        }
        guard force || brightness != lastPublishedBrightness else { return }
        lastPublishedBrightness = brightness
        let value = brightness.map { String($0) } ?? "null"
        webView.evaluateJavaScript("""
        window.dispatchEvent(new CustomEvent("eclockbrightnesschange", { detail: { brightness: \(value) } }));
        """, completionHandler: nil)
    }

    func load(_ webView: WKWebView) {
        needsReload = false
        brightnessDocumentReady = false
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
        (() => {
          let brightness = null;
          let guidedAccess = \(UIAccessibility.isGuidedAccessEnabled);
          let appLockEnabled = \(AppLockBridge.protectionEnabled);
          window.addEventListener("eclockbrightnesschange", event => {
            const value = event.detail?.brightness;
            brightness = typeof value === "number" && value >= 0 && value <= 1 ? value : null;
          });
          window.addEventListener("eclockguidedaccesschange", event => {
            const active = event.detail?.active;
            if (typeof active === "boolean") guidedAccess = active;
          });
          window.addEventListener("eclockapplockchange", event => {
            const enabled = event.detail?.enabled;
            if (typeof enabled === "boolean") appLockEnabled = enabled;
          });
          Object.defineProperty(window, "eClockNative", {
            value: Object.freeze({
              ...\(json),
              get brightness() { return brightness; },
              get guidedAccess() { return guidedAccess; },
              get appLockEnabled() { return appLockEnabled; },
              bundledAdhanScheduler: true
            }),
            configurable: false,
            writable: false
          });
        })();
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
        guard navigationAction.navigationType == .linkActivated else { return }
        let isDeveloperEmail = url.absoluteString == "mailto:eisa.alshamsi@gmail.com"
            && navigationAction.sourceFrame.isMainFrame
            && BundledWebHandler.owns(navigationAction.sourceFrame.request.url)
        if url.scheme?.lowercased() == "https" || isDeveloperEmail {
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
        appLock.endDocument()
        clockTick.releaseSound()
        brightnessDocumentReady = false
        AlarmBridge.shared.stopPlayback(in: webView)
        AdhanBridge.shared.stopPlayback(in: webView)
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

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        appLock.endDocument()
        clockTick.releaseSound()
        brightnessDocumentReady = false
        AdhanBridge.shared.stopPlayback(in: webView)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        appLock.publish()
        AdhanBridge.shared.updateScheduledScene(in: webView)
        brightnessDocumentReady = BundledWebHandler.owns(webView.url)
        publishBrightness(in: webView, force: true)
        publishGuidedAccess(in: webView)
        (webView as? ClockWebView)?.publishDisplayOrientation(force: true)
        #if DEBUG
        runSmoke(in: webView, isBundled: brightnessDocumentReady)
        #endif
    }

    #if DEBUG
    private var smokeStarted = false
    private var smokeFinished = false
    private var smokeWatchdog: Task<Void, Never>?

    private func startSmokeWatchdog() {
        guard SmokeTrace.requested, !smokeFinished, smokeWatchdog == nil else { return }
        smokeWatchdog = Task { @MainActor [weak self] in
            try? await Task.sleep(for: .seconds(60))
            guard !Task.isCancelled else { return }
            self?.finishSmoke(["ok": false, "error": "Native smoke watchdog expired"])
        }
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        if SmokeTrace.requested {
            SmokeTrace.mark("did-commit bundled=\(BundledWebHandler.owns(webView.url))")
        }
    }

    private func runSmoke(in webView: WKWebView, isBundled: Bool) {
        guard SmokeTrace.requested, !smokeFinished else { return }
        SmokeTrace.mark("did-finish bundled=\(isBundled)")
        guard !smokeStarted, isBundled else { return }
        smokeStarted = true
        smokeWatchdog?.cancel()
        smokeWatchdog = nil
        startSmokeWatchdog()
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
                var verifiedReport = report
                if report["ok"] as? Bool == true {
                    let staysAwake = UIApplication.shared.isIdleTimerDisabled
                    verifiedReport["nativeStayAwake"] = staysAwake
                    if !staysAwake {
                        verifiedReport["ok"] = false
                        verifiedReport["error"] = "The foreground app did not disable the idle timer"
                    }
                }
                self?.finishSmoke(verifiedReport)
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
    const checkpoint = stage => {
      phase = stage;
      window.webkit.messageHandlers.eClockSmokePhase.postMessage(stage);
    };
    const bounded = (promise, duration = 5000) => {
      const taskPhase = phase;
      let timeout;
      const deadline = new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error(taskPhase + " timed out")), duration);
      });
      return Promise.race([promise, deadline]).finally(() => clearTimeout(timeout));
    };
    try {
      checkpoint("origin");
      if (origin !== "eclock://app") throw new Error("Wrong bundled origin");
      checkpoint("clock");
      const readClock = () => document.getElementById("clock-value")?.textContent.trim() ?? "";
      let clockValue = readClock();
      for (let attempt = 0; attempt < 50 && !/\p{Nd}/u.test(clockValue); attempt++) {
        await new Promise(resolve => setTimeout(resolve, 100));
        clockValue = readClock();
      }
      if (!/\p{Nd}/u.test(clockValue)) throw new Error("The clock did not render");

      checkpoint("metadata");
      const { version, build } = window.eClockNative ?? {};
      const versionLabel = document.getElementById("app-version-number")?.textContent.trim();
      if (!version || !build || versionLabel !== `${version} (${build})`) {
        throw new Error("The native app version did not render");
      }
      const developerEmail = document.getElementById("app-developer-email");
      const emailLine = developerEmail?.parentElement;
      if (developerEmail?.textContent !== "eisa.alshamsi@gmail.com"
          || developerEmail.getAttribute("href") !== "mailto:eisa.alshamsi@gmail.com"
          || emailLine?.dir !== "ltr"
          || !emailLine.previousElementSibling?.matches('.app-about-content > p[lang="en"]')) {
        throw new Error("About did not show the developer email below the attribution");
      }
      const guidedAccessStatus = document.getElementById("app-guided-access-status");
      if (typeof window.eClockNative.guidedAccess !== "boolean" || guidedAccessStatus?.hidden
          || !guidedAccessStatus?.textContent.trim()) {
        throw new Error("Settings did not report the iPad Guided Access session status");
      }
      const appLock = window.webkit.messageHandlers.eClockAppLock;
      const protection = await bounded(appLock.postMessage({ action: "status" }));
      if (typeof window.eClockNative.appLockEnabled !== "boolean" || typeof protection.enabled !== "boolean"
          || typeof protection.locked !== "boolean" || !Number.isSafeInteger(protection.revision)
          || document.getElementById("app-lock-settings").hidden) {
        throw new Error("The native app controls protection status was unavailable");
      }

      checkpoint("display-fit");
      const root = document.documentElement;
      const settingsKey = "eclock.preferences";
      const savedSettings = localStorage.getItem(settingsKey);
      const settings = JSON.parse(savedSettings ?? "{}");
      const reloadSettings = () => dispatchEvent(new StorageEvent("storage", { key: settingsKey }));
      function fitsViewport(element) {
        if (!element || element.hidden) return false;
        const box = element.getBoundingClientRect();
        return box.height > 0 && box.top >= -1 && box.bottom <= innerHeight + 1
          && root.scrollHeight <= root.clientHeight + 1;
      }
      function fitsDateLine(element) {
        const line = element.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(element);
        const text = range.getBoundingClientRect();
        return !element.hidden && getComputedStyle(element).whiteSpace === "nowrap"
          && text.width > 0 && text.left >= line.left - 1 && text.right <= line.right + 1;
      }
      if (root.dataset.platform !== "ipad") throw new Error("The iPad layout did not activate");
      try {
        localStorage.setItem(settingsKey, JSON.stringify({
          ...settings, schemaVersion: 1,
          clock: { ...settings.clock, hourCycle: "h12" },
          calendar: {
            ...settings.calendar, calendarSystem: "gregory-hijri", showWeekNumbers: true,
            showDuror: true, showPrayerTimes: true, prayerCityId: "292968"
          },
          display: { ...settings.display, layout: "calendar-first", keepAwake: false, theme: "light", autoDim: true }
        }));
        reloadSettings();
        await bounded(new Promise(resolve => requestAnimationFrame(resolve)));
        const display = document.getElementById("display");
        const { rowGap, columnGap } = getComputedStyle(display);
        if (getComputedStyle(display).touchAction !== "manipulation") {
          throw new Error("The clock dashboard still allows double-tap zoom");
        }
        const weekdays = [...document.querySelectorAll("#calendar-weekdays .weekday-full")];
        if (document.querySelector('[name="layout"]') || display.firstElementChild.id !== "clock-face"
            || rowGap !== "4px" || columnGap !== "4px"
            || weekdays.length !== 7 || weekdays.some(day => getComputedStyle(day).display === "none")) {
          throw new Error("The balanced clock and Arabic weekday headers did not render");
        }
        const tiles = Array.from(document.querySelectorAll("#prayer-schedule [data-prayer]"));
        const top = tiles[0]?.getBoundingClientRect().top;
        const heading = document.getElementById("prayer-heading").getBoundingClientRect();
        const city = document.getElementById("prayer-city-name").getBoundingClientRect();
        if (!fitsViewport(display) || city.height === 0 || city.top < heading.bottom || city.bottom > top
            || tiles.length !== 6
            || tiles.some(tile => !fitsViewport(tile) || Math.abs(tile.getBoundingClientRect().top - top) > 1)) {
          throw new Error("The prayer heading, city and horizontal schedule did not fit in order");
        }
        const clockDate = document.getElementById("clock-date");
        const dualDateLines = [document.getElementById("clock-weekday"), clockDate,
          document.getElementById("clock-secondary-date")];
        if (!dualDateLines.every(fitsDateLine) || document.getElementById("clock-zone")
            || !document.getElementById("clock-settings").contains(document.getElementById("zone-status"))) {
          throw new Error("The paired clock dates did not fit on separate lines or showed the time zone on the dashboard");
        }
        const liveDate = clockDate.dateTime;
        const previewButton = document.querySelector('#calendar-days button[data-calendar-ordinal]:not([aria-current="date"])');
        const cellBounds = previewButton.parentElement.getBoundingClientRect();
        for (const value of previewButton.querySelectorAll(".calendar-day-primary, .calendar-day-secondary")) {
          const bounds = value.getBoundingClientRect();
          if (bounds.left < cellBounds.left - 1 || bounds.right > cellBounds.right + 1
              || bounds.top < cellBounds.top - 1 || bounds.bottom > cellBounds.bottom + 1) {
            throw new Error("A calendar numeral exceeded its date cell");
          }
        }
        previewButton.click();
        if (clockDate.dateTime === liveDate || !document.querySelector('#calendar-days button[aria-pressed="true"]')) {
          throw new Error("Selecting a calendar day did not preview its date");
        }
        document.getElementById("calendar-today").click();
        if (clockDate.dateTime !== liveDate || document.querySelector('#calendar-days button[aria-pressed="true"]')) {
          throw new Error("Today did not restore the live date");
        }
        document.getElementById("duror-open").click();
        const wheelPage = document.getElementById("duror-page");
        if (!fitsViewport(wheelPage)
            || !fitsViewport(document.getElementById("duror-wheel"))
            || !fitsViewport(document.getElementById("duror-secondary-date"))
            || !wheelPage.querySelector(".duror-needle-grab")) {
          throw new Error("Dirat Al-Duror exceeds the iPad viewport");
        }
        document.getElementById("duror-seasonal-open").click();
        const seasonalPage = document.getElementById("duror-seasonal-page");
        const seasonalSecondary = document.getElementById("duror-seasonal-secondary-date");
        if (!wheelPage.hidden || !fitsViewport(seasonalPage) || !seasonalPage.querySelector("#duror-details dl")
            || seasonalSecondary.hidden || seasonalSecondary.dateTime !== document.getElementById("duror-date").dateTime) {
          throw new Error("The seasonal calendar did not open as a separate screen");
        }
        document.getElementById("duror-seasonal-back").click();
        if (!seasonalPage.hidden || !fitsViewport(wheelPage)) throw new Error("The seasonal calendar failed to return to the wheel");
        document.getElementById("duror-back").click();
        const samples = [[null, false], [0.18, false], [0.16, false], [0.12, true], [0.15, true], [0.17, false]];
        for (const [brightness, expected] of samples) {
          dispatchEvent(new CustomEvent("eclockbrightnesschange", { detail: { brightness } }));
          if (root.hasAttribute("data-room-dim") !== expected || root.dataset.theme !== (expected ? "dark" : "light")) {
            throw new Error("Automatic dimming did not switch between dark and the selected theme");
          }
        }
        if (JSON.parse(localStorage.getItem(settingsKey)).display.theme !== "light") {
          throw new Error("Automatic dimming replaced the saved theme");
        }
        if (document.querySelector('[name="keepAwake"]')
            || typeof window.webkit.messageHandlers.eClockStayAwake?.postMessage === "function") {
          throw new Error("The native foreground idle policy still depends on a web setting");
        }
      } finally {
        if (savedSettings === null) localStorage.removeItem(settingsKey);
        else localStorage.setItem(settingsKey, savedSettings);
        reloadSettings();
      }

      checkpoint("clock-display");
      const nativeOrientation = window.eClockViewportOrientation;
      const clockPane = document.getElementById("clock-face");
      const calendarPane = document.getElementById("calendar");
      const dial = document.getElementById("analog-dial");
      const styleSelect = document.getElementById("clock-style");
      const faceSelect = document.getElementById("analog-face");
      const faceSetting = document.getElementById("analog-face-setting");
      const secondsSetting = document.getElementById("digital-seconds-setting");
      const secondsOption = document.getElementById("show-seconds");
      const tickOption = document.getElementById("play-clock-tick");
      const astronomyOption = document.getElementById("show-astronomy");
      const countdownOption = document.getElementById("show-prayer-countdown");
      const countdown = document.getElementById("prayer-countdown");
      const countdownLabel = document.getElementById("prayer-countdown-label");
      const countdownValue = document.getElementById("prayer-countdown-value");
      const primaryDate = document.getElementById("clock-date");
      const astronomy = document.getElementById("astronomy-display");
      const moon = document.getElementById("astronomy-moon");
      const phaseName = document.getElementById("astronomy-phase-name");
      const sunrise = document.getElementById("astronomy-sunrise");
      const sunset = document.getElementById("astronomy-sunset");
      const change = (element, value) => {
        element.value = value;
        element.dispatchEvent(new Event("change", { bubbles: true }));
      };
      if (!["portrait", "landscape"].includes(nativeOrientation) || root.dataset.ipadOrientation !== nativeOrientation) {
        throw new Error("The native view did not publish its orientation");
      }
      try {
        localStorage.setItem(settingsKey, JSON.stringify({
          ...settings, schemaVersion: 1, locale: "ar-AE",
          clock: { ...settings.clock, showSeconds: false },
          calendar: { ...settings.calendar, prayerCityId: "292968", showPrayerTimes: false,
            showPrayerCountdown: false, calendarSystem: "gregory" },
          display: { ...settings.display, clockStyle: "digital", analogFace: "classic", playClockTick: false },
        }));
        reloadSettings();
        await bounded(new Promise(resolve => requestAnimationFrame(resolve)));
        if (astronomyOption.checked || !astronomy.hidden || !fitsDateLine(primaryDate)) {
          throw new Error("Default astronomy or the single-line clock date did not render as expected");
        }
        if (countdownOption.checked || !countdown.hidden) throw new Error("Prayer countdown was not off by default");
        function showCountdown(enabled) {
          countdownOption.checked = enabled;
          countdownOption.dispatchEvent(new Event("change", { bubbles: true }));
        }
        async function checkCountdown(anchor, visualAnchor = anchor) {
          await bounded(new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          if (countdown.hidden || countdown.previousElementSibling !== anchor
              || !fitsViewport(countdown) || countdownValue.dir !== "ltr"
              || !/^[0-9٠-٩]{2}:[0-9٠-٩]{2}$/.test(countdownValue.textContent)
              || !document.getElementById("prayer-times").hidden
              || JSON.parse(localStorage.getItem(settingsKey)).calendar.showPrayerCountdown !== true) {
            throw new Error("Prayer countdown did not fit below its anchor independently of the timetable");
          }
          const gap = countdown.getBoundingClientRect().top - visualAnchor.getBoundingClientRect().bottom;
          const countdownSize = parseFloat(getComputedStyle(countdown).fontSize);
          const dateSize = parseFloat(getComputedStyle(primaryDate).fontSize);
          if (Math.abs(gap - 30) > 1 || Math.abs(countdownSize - dateSize / 2) > 0.05) {
            throw new Error(`Prayer countdown geometry below ${visualAnchor.id} had gap ${gap} and font sizes ${countdownSize}/${dateSize}`);
          }
          const arabicPrayers = ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"];
          if (!arabicPrayers.some(prayer => countdownLabel.textContent.trim() === `تحين صلاة ${prayer} بعد`)) {
            throw new Error("Prayer countdown did not use the approved Arabic wording");
          }
        }
        function showAstronomy(enabled) {
          astronomyOption.checked = enabled;
          astronomyOption.dispatchEvent(new Event("change", { bubbles: true }));
        }
        showCountdown(true);
        await checkCountdown(primaryDate);
        showAstronomy(true);
        await checkCountdown(astronomy);
        showCountdown(false);
        await bounded(new Promise(resolve => requestAnimationFrame(resolve)));
        const alarmLauncher = document.getElementById("alarm-open");
        if (astronomy.hidden || astronomy.getBoundingClientRect().top < alarmLauncher.getBoundingClientRect().bottom - 1
            || !sunrise.dateTime || !sunset.dateTime || !document.getElementById("prayer-times").hidden
            || JSON.parse(localStorage.getItem(settingsKey)).display.showAstronomy !== true) {
          throw new Error("Digital astronomy did not show local solar times below the alarm independently of prayer times");
        }
        const phaseSize = parseFloat(getComputedStyle(phaseName).fontSize);
        const dateSize = parseFloat(getComputedStyle(document.getElementById("clock-date")).fontSize);
        const astroLayout = getComputedStyle(astronomy);
        const compactSolar = getComputedStyle(sunrise.closest(".astronomy-solar-times")).display === "contents";
        const solarGap = compactSolar ? astroLayout.columnGap : astroLayout.rowGap;
        const arabicPhases = ["محاق", "هلال متزايد", "تربيع أول", "أحدب متزايد", "بدر", "أحدب متناقص", "تربيع أخير", "هلال متناقص"];
        if (Math.abs(dateSize - phaseSize - 5) > 0.01 || moon.getBoundingClientRect().width <= 24 || solarGap !== "30px"
            || !arabicPhases.includes(phaseName.textContent)) {
          throw new Error("Digital lunar text or artwork did not render at the enlarged size with the approved Arabic names");
        }
        change(styleSelect, "analog");
        if (faceSelect.value !== "classic" || tickOption.checked || tickOption.disabled || !secondsSetting.hidden) {
          throw new Error("Classic did not expose its optional tick independently of digital seconds");
        }
        change(faceSelect, "instrument");
        await bounded(new Promise(resolve => requestAnimationFrame(resolve)));
        const dialBounds = dial.getBoundingClientRect();
        const visibleNumbers = [...dial.querySelectorAll(".analog-number")]
          .filter(number => getComputedStyle(number).display !== "none");
        const date = document.getElementById("clock-date").getBoundingClientRect();
        const launcher = document.getElementById("alarm-open").getBoundingClientRect();
        if (dial.hidden || faceSetting.hidden || !fitsViewport(dial) || dialBounds.width < 80
            || Math.abs(dialBounds.width - dialBounds.height) > 1 || visibleNumbers.length !== 4
            || root.dataset.analogFace !== "instrument" || dial.getAttribute("aria-hidden") !== "true"
            || dial.querySelector(".analog-hand-second").hidden || Math.abs(launcher.top - date.bottom - 17) > 1) {
          throw new Error("The analog dial, date or alarm did not render in the dashboard");
        }
        const pivot = dial.querySelector(".analog-pivot").getBoundingClientRect();
        const moonBounds = moon.getBoundingClientRect();
        const pivotX = pivot.left + pivot.width / 2;
        const sameAxis = Math.abs(moonBounds.left + moonBounds.width / 2 - pivotX) <= 1;
        const moonTrack = parseFloat(getComputedStyle(astronomy).gridTemplateRows);
        const moonCenterY = moonBounds.top + moonBounds.height / 2;
        const expectedMoonCenterY = astronomy.getBoundingClientRect().top + moonTrack / 2 + 10;
        const adjustedMoon = Math.abs(moonBounds.width - moonTrack * 2 / 3) <= 1
          && Math.abs(moonBounds.height - moonBounds.width) <= 1 && Math.abs(moonCenterY - expectedMoonCenterY) <= 1;
        const rtlSunrise = sunrise.getBoundingClientRect().left > pivotX && sunset.getBoundingClientRect().right < pivotX;
        if (!dial.contains(astronomy) || moonBounds.top < pivot.bottom - 1 || !sameAxis
            || !rtlSunrise || !adjustedMoon
            || document.getElementById("astronomy-analog-summary").hidden) {
          throw new Error("Analog astronomy did not place the smaller, lowered Moon below the hands");
        }
        showCountdown(true);
        await checkCountdown(document.getElementById("analog-clock-area"), dial);
        showCountdown(false);
        reloadSettings();
        if (styleSelect.value !== "analog" || faceSelect.value !== "instrument") {
          throw new Error("The clock style and face were not restored");
        }
        window.eClockViewportOrientation = "portrait";
        dispatchEvent(new Event("eclockviewportorientation"));
        if (calendarPane.getBoundingClientRect().top - clockPane.getBoundingClientRect().bottom < 3) {
          throw new Error("Portrait did not place the clock above the calendar");
        }
        tickOption.checked = true;
        tickOption.dispatchEvent(new Event("change", { bubbles: true }));
        const tickCount = () => window.__eClockClockTickReceipts ?? 0;
        const secondHand = dial.querySelector(".analog-hand-second");
        const angle = () => parseFloat(secondHand.style.getPropertyValue("--analog-angle"));
        const before = tickCount();
        const startingAngle = angle();
        for (let attempt = 0; attempt < 25 && tickCount() === before; attempt++) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        if (secondHand.hidden || angle() === startingAngle || tickCount() <= before
            || getComputedStyle(secondHand).transitionDuration !== "0s") {
          throw new Error("The quartz hand did not step or trigger the native sound");
        }
        change(styleSelect, "digital");
        if (!dial.hidden || !faceSetting.hidden || secondsSetting.hidden || secondsOption.checked) {
          throw new Error("Digital mode did not restore its own seconds setting");
        }
        if (dial.contains(astronomy) || !document.getElementById("astronomy-analog-summary").hidden) {
          throw new Error("Digital astronomy did not return to the clock details");
        }
        showAstronomy(false);
        if (!astronomy.hidden || JSON.parse(localStorage.getItem(settingsKey)).display.showAstronomy !== false) {
          throw new Error("Turning off astronomy did not hide and save the display preference");
        }
        const quiet = tickCount();
        await new Promise(resolve => setTimeout(resolve, 1100));
        if (tickCount() !== quiet) throw new Error("Digital mode still played quartz ticks");
      } finally {
        window.eClockViewportOrientation = nativeOrientation;
        dispatchEvent(new Event("eclockviewportorientation"));
        if (savedSettings === null) localStorage.removeItem(settingsKey);
        else localStorage.setItem(settingsKey, savedSettings);
        reloadSettings();
      }

      checkpoint("header-controls");
      const header = document.querySelector(".app-header");
      const controlsHidden = () => header.hasAttribute("data-controls-hidden");
      const idleAlarm = document.getElementById("alarm-open");
      const idleRoster = document.getElementById("alarm-roster");
      const futureAlarmTime = `${String((new Date().getHours() + 2) % 24).padStart(2, "0")}:09`;
      try {
        localStorage.setItem(settingsKey, JSON.stringify({ ...settings, schemaVersion: 1,
          alarms: [
            { id: "smoke-active", time: futureAlarmTime, enabled: true, tone: "twin-bell", name: "Active alarm" },
            { id: "smoke-inactive", time: "07:00", enabled: false, tone: "twin-bell", name: "Inactive alarm" },
          ],
        }));
        reloadSettings();
        for (let attempt = 0; attempt < 60 && !controlsHidden(); attempt++) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        if (!controlsHidden() || getComputedStyle(header).opacity !== "0" || getComputedStyle(idleAlarm).opacity !== "0"
            || getComputedStyle(idleAlarm).pointerEvents !== "none" || idleRoster.hidden || idleRoster.children.length !== 1
            || idleRoster.querySelector("time").dateTime !== futureAlarmTime || !fitsViewport(idleRoster)) {
          throw new Error("The inactive iPad controls did not hide while preserving the enabled alarm time");
        }
        document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
        if (controlsHidden() || getComputedStyle(idleAlarm).opacity !== "1") {
          throw new Error("Touch did not reveal the iPad header and alarm launcher");
        }
      } finally {
        if (savedSettings === null) localStorage.removeItem(settingsKey);
        else localStorage.setItem(settingsKey, savedSettings);
        reloadSettings();
      }

      checkpoint("included-typefaces");
      for (const family of ["eClock Tajawal", "eClock Readex Pro"]) {
        const faces = await bounded(document.fonts.load(`700 22px "${family}"`, "٠١٢ ABC"));
        if (!faces.some(face => face.status === "loaded")) throw new Error("Could not load " + family);
      }

      checkpoint("alarm");
      const alarmTones = ["twin-bell", "digital-beep", "rising-chime", "classic-bell", "westminster", "radio-buzzer"];
      const alarm = window.webkit.messageHandlers.eClockAlarm;
      if (!document.getElementById("alarm-ringing").hidden || typeof alarm?.postMessage !== "function") {
        throw new Error("The native alarm bridge did not load");
      }
      const alarmDialog = document.getElementById("alarm-dialog");
      try {
        localStorage.setItem(settingsKey, JSON.stringify({ ...settings, schemaVersion: 1, alarms: [] }));
        reloadSettings();
        const openAlarms = document.getElementById("alarm-open");
        const clock = document.getElementById("clock-face");
        if (!clock.contains(openAlarms)
            || !(document.getElementById("clock-date").compareDocumentPosition(openAlarms) & Node.DOCUMENT_POSITION_FOLLOWING)) {
          throw new Error("The alarm launcher was not below the date");
        }
        openAlarms.click();
        if (!alarmDialog.open) throw new Error("The alarm editor did not open from the clock");
        const addAlarm = document.getElementById("alarm-add");
        for (let index = 0; index < 5; index++) addAlarm.click();
        const rows = [...document.querySelectorAll("#alarm-list [data-alarm-id]")];
        const toneOptions = [...(rows[0]?.querySelector('[data-alarm-field="tone"]').options ?? [])].map(option => option.value);
        if (rows.length !== 4 || JSON.stringify(toneOptions) !== JSON.stringify(alarmTones)) {
          throw new Error("The alarm editor did not provide four alarms and the six packaged tones");
        }
        const roster = document.getElementById("alarm-roster");
        if (!roster.hidden || roster.children.length !== 0
            || !(openAlarms.compareDocumentPosition(roster) & Node.DOCUMENT_POSITION_FOLLOWING)) {
          throw new Error("The main clock showed newly created disabled alarms");
        }
        const name = rows[0].querySelector('[data-alarm-field="name"]');
        name.value = "موعد اختبار الحروف العربية";
        name.dispatchEvent(new Event("change", { bubbles: true }));
        const alarmTime = rows[0].querySelector('[data-alarm-field="time"]');
        change(alarmTime, futureAlarmTime);
        const alarmEnabled = rows[0].querySelector('[data-alarm-field="enabled"]');
        alarmEnabled.checked = true;
        alarmEnabled.dispatchEvent(new Event("change", { bubbles: true }));
        if (JSON.parse(localStorage.getItem(settingsKey)).alarms[0].name !== name.value
            || roster.hidden || roster.children.length !== 1
            || roster.querySelector(".alarm-roster-name")?.textContent !== name.value) {
          throw new Error("The iPad did not show the enabled named alarm below the launcher");
        }
        const repeat = rows[0].querySelector('[data-alarm-field="repeat"]');
        const repeats = Array.from(repeat.options, ({ value }) => value);
        if (repeats.length !== 4 || !["once", "daily", "weekly", "prayer"].every(value => repeats.includes(value))) {
          throw new Error("The alarm repeat options were missing");
        }
        repeat.value = "weekly";
        repeat.dispatchEvent(new Event("change", { bubbles: true }));
        const weekly = JSON.parse(localStorage.getItem(settingsKey)).alarms[0];
        if (weekly.repeat !== "weekly" || weekly.weekdays.length !== 1) {
          throw new Error("The iPad failed to persist the repeat schedule");
        }
        change(repeat, "prayer");
        change(rows[0].querySelector('[data-alarm-field="prayer"]'), "maghrib");
        change(rows[0].querySelector('[data-alarm-field="prayerOffset"]'), "-20");
        const relative = JSON.parse(localStorage.getItem(settingsKey)).alarms[0];
        if (relative.repeat !== "prayer" || relative.prayer !== "maghrib" || relative.prayerOffset !== -20) {
          throw new Error("The iPad failed to persist a prayer-linked alarm");
        }
      } finally {
        if (alarmDialog.open) alarmDialog.close();
        if (savedSettings === null) localStorage.removeItem(settingsKey);
        else localStorage.setItem(settingsKey, savedSettings);
        reloadSettings();
      }
      const authorization = await bounded(alarm.postMessage({ action: "status" }));
      if (!["notDetermined", "authorized", "denied"].includes(authorization.status)) {
        throw new Error("The alarm could not read its notification status");
      }
      const disabledAlarm = { id: "smoke-probe", enabled: false, time: "08:09", tone: "westminster",
        name: "eClock", title: "eClock", body: "Disabled", repeat: "daily", weekdays: [], date: null };
      const invalid = await bounded(alarm.postMessage({ action: "configure", timeZone: "device",
        alarms: [disabledAlarm, disabledAlarm] }));
      const repeatProbe = await bounded(alarm.postMessage({ action: "configure", timeZone: "Asia/Dubai",
        alarms: [{ ...disabledAlarm, repeat: "weekly", weekdays: [0, 6] },
          { ...disabledAlarm, id: "smoke-once", repeat: "once", date: "2099-03-01" }] }));
      const futurePrayer = Date.UTC(2099, 2, 1, 18, 22);
      const prayerProbe = { ...disabledAlarm, repeat: "prayer", prayerInstants: [futurePrayer] };
      const prayerAccepted = await bounded(alarm.postMessage({ action: "configure", timeZone: "Asia/Dubai",
        alarms: [prayerProbe] }));
      const prayerRejected = await bounded(alarm.postMessage({ action: "configure", timeZone: "Asia/Dubai",
        alarms: [{ ...prayerProbe, prayerInstants: [futurePrayer, futurePrayer] }] }));
      const cleanup = await bounded(alarm.postMessage({ action: "configure", timeZone: "Asia/Dubai",
        alarms: [disabledAlarm] }));
      const pending = await bounded(alarm.postMessage({ action: "pending" }));
      if (invalid.status !== "unavailable" || !["notDetermined", "authorized", "denied"].includes(cleanup.status)
          || repeatProbe.status === "unavailable" || prayerAccepted.status === "unavailable"
          || prayerRejected.status !== "unavailable" || pending.alarms.length !== 0) {
        throw new Error("The alarm bridge accepted a duplicate or scheduled a disabled alarm");
      }
      for (const tone of alarmTones) {
        const preview = await bounded(alarm.postMessage({ action: "preview", tone }));
        const stop = await bounded(alarm.postMessage({ action: "stop" }));
        if (!preview.ok || !stop.ok) throw new Error("Could not preview the native alarm tone " + tone);
      }

      checkpoint("photo-screensaver");
      const originalTimeout = window.setTimeout;
      const originalClearTimeout = window.clearTimeout;
      const originalPerformanceNow = Object.getOwnPropertyDescriptor(window.performance, "now");
      const saverCallbacks = new Map();
      let saverNow = 0;
      let nextSaverTimer = -1;
      Object.defineProperty(window.performance, "now", { configurable: true, value: () => saverNow });
      window.setTimeout = (callback, delay, ...args) => {
        if (delay !== 600_000 && delay !== 10_000) return originalTimeout(callback, delay, ...args);
        const id = nextSaverTimer--;
        saverCallbacks.set(id, { delay, callback });
        return id;
      };
      window.clearTimeout = id => {
        if (!saverCallbacks.delete(id)) originalClearTimeout(id);
      };
      const advanceSaver = delay => {
        const [id, entry] = saverCallbacks.entries().next().value ?? [];
        if (saverCallbacks.size !== 1 || entry?.delay !== delay) {
          throw new Error(`The photo display did not schedule a ${delay} ms phase`);
        }
        saverCallbacks.delete(id);
        saverNow += delay;
        entry.callback();
      };
      try {
        localStorage.setItem(settingsKey, JSON.stringify({
          ...settings, schemaVersion: 1, display: { ...settings.display, photoScreensaver: true },
        }));
        reloadSettings();
        const saver = document.getElementById("photo-screensaver");
        const saverTime = document.getElementById("screensaver-time");
        const photo = document.getElementById("screensaver-image");
        const dashboard = document.getElementById("display");
        if (!saver.hidden) throw new Error("The photo display did not wait ten minutes");
        advanceSaver(600_000);
        if (saver.hidden || !dashboard.inert || !/\p{Nd}/u.test(saverTime.textContent) || !photo.src.endsWith("/mountains.jpg")) {
          throw new Error("The first photograph did not show live clock time");
        }
        advanceSaver(10_000);
        if (!saver.hidden || dashboard.inert) throw new Error("The photo display did not return to the clock after ten seconds");
        advanceSaver(600_000);
        if (saver.hidden || !photo.src.endsWith("/beach.jpg")) throw new Error("The photo display did not rotate images");
        document.getElementById("screensaver-dismiss").click();
        if (!saver.hidden) throw new Error("Touch did not return to the clock from the photo display");
      } finally {
        if (originalPerformanceNow) Object.defineProperty(window.performance, "now", originalPerformanceNow);
        else delete window.performance.now;
        window.setTimeout = originalTimeout;
        window.clearTimeout = originalClearTimeout;
        if (savedSettings === null) localStorage.removeItem(settingsKey);
        else localStorage.setItem(settingsKey, savedSettings);
        reloadSettings();
      }

      checkpoint("adhan");
      const adhan = window.webkit.messageHandlers.eClockAdhan;
      if (typeof adhan?.postMessage !== "function" || window.eClockNative.bundledAdhanScheduler !== true) {
        throw new Error("The native adhan bridge did not load");
      }
      const recordings = ["adhan-ali-mulla-regular.mp3", "adhan-abdulmajeed-yahya-fajr.mp3",
        "adhan-mishary-alafasy-regular.mp3", "adhan-mishary-alafasy-fajr.mp3"];
      for (const [index, recording] of recordings.entries()) {
        const token = index + 1;
        const result = await bounded(adhan.postMessage({ action: "play", recording, token }));
        const stop = await bounded(adhan.postMessage({ action: "stop", token }));
        if (!result.ok || !stop.ok) throw new Error("Could not play and stop " + recording);
      }
      const nextMinute = (Math.floor(Date.now() / 60_000) + 1) * 60_000;
      const retiredRecordings = ["adhan.mp3", "adhan-madinah.mp3", "adhan-makkah.mp3", "adhan-fajr.mp3",
        ...["008", "010", "017", "019", "024", "031", "033", "034", "035", "037", "038"]
          .map(id => `adhan-islamhouse-${id}.mp3`), "https://example.com/adhan.mp3"];
      for (const recording of retiredRecordings) {
        const removed = await bounded(adhan.postMessage({ action: "play", recording, token: recordings.length + 1 }));
        const removedCall = await bounded(adhan.postMessage({
          action: "schedule", calls: [{ instantMs: nextMinute, recording }],
        }));
        if (removed.ok !== false || removedCall.ok !== false) {
          throw new Error("Native adhan accepted an unknown recording " + recording);
        }
      }
      try {
        localStorage.setItem(settingsKey, JSON.stringify({
          ...settings, schemaVersion: 1,
          calendar: { ...settings.calendar, showPrayerTimes: true, playAdhan: true,
            adhanRecordingId: "mishary-alafasy", prayerCityId: "292968" },
        }));
        reloadSettings();
        let planned;
        for (let index = 0; index < 20; index++) {
          planned = await bounded(adhan.postMessage({ action: "scheduledStatus", smoke: true }));
          if (planned.pendingCount >= 5) break;
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        if (planned.pendingCount < 5) throw new Error("The real prayer timetable was not handed to the native scheduler");
        if (!document.getElementById("adhan-enable-audio").hidden
            || document.getElementById("adhan-preview-regular").hidden
            || document.getElementById("adhan-preview-fajr").hidden) {
          throw new Error("Adhan preview did not match the available recordings");
        }
      } finally {
        if (savedSettings === null) localStorage.removeItem(settingsKey);
        else localStorage.setItem(settingsKey, savedSettings);
        reloadSettings();
      }

      const stopAdhan = document.getElementById("adhan-stop");
      const scheduledStatus = () => bounded(adhan.postMessage({ action: "scheduledStatus", smoke: true }));
      const scheduleAdhan = (calls, retrySinceMs) => bounded(adhan.postMessage({
        action: "schedule", smoke: true, calls, ...(retrySinceMs === undefined ? {} : { retrySinceMs }),
      }));
      const resetScheduled = async () => {
        const state = await bounded(adhan.postMessage({ action: "resetScheduledSmokeState", smoke: true }));
        if (!state.ok || state.armed || state.playing || state.pendingCount !== 0) {
          throw new Error("Could not reset the native adhan smoke plan");
        }
      };
      const verifyScheduledOnset = async recording => {
        const instantMs = Date.now() + 2_200;
        const plan = await scheduleAdhan([{ instantMs, recording }]);
        if (!plan.ok || plan.playing) throw new Error("Could not schedule the native adhan");
        const deadline = performance.now() + 4_000;
        let armedLeadMs = null;
        let firstProgress, secondProgress;
        while (performance.now() < deadline) {
          const state = await scheduledStatus();
          if (!Number.isFinite(state.sampledAtMs) || !Number.isFinite(state.audioSeconds)) {
            throw new Error("Native adhan status did not contain a timestamped playhead");
          }
          if (state.sampledAtMs < instantMs) {
            if (state.playing || state.audioSeconds > 0.005 || !stopAdhan.hidden) {
              throw new Error("The native adhan started before its scheduled instant");
            }
            if (state.armed && armedLeadMs === null) {
              armedLeadMs = Math.round(instantMs - state.sampledAtMs);
            }
          } else if (state.playing && state.recording === recording && state.audioSeconds > 0.02) {
            if (!firstProgress) firstProgress = state;
            else if (state.sampledAtMs > firstProgress.sampledAtMs
                && state.audioSeconds > firstProgress.audioSeconds + 0.02) {
              secondProgress ??= state;
            }
            if (secondProgress && !stopAdhan.hidden) break;
          }
          await new Promise(resolve => setTimeout(resolve, 25));
        }
        if (armedLeadMs === null || armedLeadMs <= 0) {
          throw new Error("The native adhan was not armed with a stationary playhead before its scheduled instant");
        }
        if (!firstProgress || !secondProgress || stopAdhan.hidden) {
          throw new Error("The selected recording did not advance its native playhead or expose Stop");
        }
        const progressObservedMs = Math.round(firstProgress.sampledAtMs - instantMs);
        // Extrapolate to zero from adjacent native wall-clock and playhead samples, independently of play() returning.
        const estimates = [firstProgress, secondProgress].map(sample => sample.sampledAtMs - sample.audioSeconds * 1_000 - instantMs);
        const latencyMs = Math.round((estimates[0] + estimates[1]) / 2);
        if (progressObservedMs < 0 || progressObservedMs >= 1_000 || latencyMs < -100 || latencyMs >= 1_000) {
          throw new Error(`Native adhan onset was outside the first second: estimated ${latencyMs}ms, observed ${progressObservedMs}ms`);
        }
        return { armedLeadMs, latencyMs, progressObservedMs };
      };
      const stopScheduledAdhan = async () => {
        stopAdhan.click();
        for (let index = 0; index < 20; index++) {
          const state = await scheduledStatus();
          if (stopAdhan.hidden && !state.playing && !state.armed && state.audioSeconds === 0) return;
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        throw new Error("Stop did not end the scheduled adhan");
      };
      let bundledOnset, importedOnset;
      checkpoint("adhan-scheduled");
      try {
        const recording = "adhan-mishary-alafasy-fajr.mp3";
        await resetScheduled();
        bundledOnset = await verifyScheduledOnset(recording);
        checkpoint("adhan-interrupt");
        const paused = await bounded(adhan.postMessage({ action: "simulateScheduledInterruption", smoke: true, began: true }));
        await new Promise(resolve => setTimeout(resolve, 200));
        const stillPaused = await scheduledStatus();
        if (!paused.interrupted || !stillPaused.interrupted || stopAdhan.hidden
            || Math.abs(stillPaused.audioSeconds - paused.audioSeconds) > 0.05) {
          throw new Error("An audio interruption did not pause the scheduled adhan playback");
        }
        checkpoint("adhan-resume");
        await bounded(adhan.postMessage({ action: "simulateScheduledInterruption", smoke: true, began: false }));
        let state;
        for (let index = 0; index < 25; index++) {
          await new Promise(resolve => setTimeout(resolve, 100));
          state = await scheduledStatus();
          if (state.playing && state.audioSeconds > paused.audioSeconds + 0.08) break;
        }
        if (!state.playing || state.interrupted || state.audioSeconds <= paused.audioSeconds + 0.08
            || state.recording !== recording || stopAdhan.hidden) {
          throw new Error("The scheduled adhan did not resume from its interrupted position");
        }
        await stopScheduledAdhan();

        checkpoint("adhan-expired");
        await resetScheduled();
        await scheduleAdhan([]);
        const retrySinceMs = Date.now();
        const expiredCall = { instantMs: retrySinceMs + 100, recording };
        await new Promise(resolve => setTimeout(resolve, 1_250));
        const expiredPlan = await scheduleAdhan([expiredCall], retrySinceMs);
        const quiet = await scheduledStatus();
        if (!expiredPlan.ok || quiet.sampledAtMs < expiredCall.instantMs + 1_000
            || quiet.armed || quiet.playing || quiet.pendingCount !== 0 || quiet.audioSeconds !== 0 || !stopAdhan.hidden) {
          throw new Error("A retried adhan started or stayed pending after its first second had expired");
        }

        checkpoint("adhan-imported-scheduled");
        await resetScheduled();
        const response = await bounded(fetch(new URL(`./assets/audio/${recording}`, location.href)));
        if (!response.ok) throw new Error("Could not load the local recording used for the import");
        const file = await bounded(response.blob());
        const audio = await bounded(new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(",") + 1));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        }));
        const imported = await bounded(adhan.postMessage({ action: "prepareScheduledAudio", files: { fajr: audio } }));
        const importedRecording = imported.recordings?.fajr;
        if (!imported.ok || typeof importedRecording !== "string" || !importedRecording || importedRecording === recording) {
          throw new Error("Native adhan did not register the imported recording under its own identifier");
        }
        importedOnset = await verifyScheduledOnset(importedRecording);
        await stopScheduledAdhan();
      } finally {
        await bounded(adhan.postMessage({ action: "schedule", calls: [] }));
        await resetScheduled();
      }

      checkpoint("assets");
      const photos = ["mountains", "beach", "forest", "city"];
      const paths = ["./js/main.js", "./css/clock.css", ...recordings.map(recording => `./assets/audio/${recording}`),
        ...alarmTones.map(tone => `./assets/audio/alarms/${tone}.wav`),
        ...photos.map(photo => `./assets/screensaver/${photo}.jpg`)];
      const expectedTypes = ["text/javascript", "text/css", ...recordings.map(() => "audio/mpeg"),
        ...alarmTones.map(() => "audio/wav"), ...photos.map(() => "image/jpeg")];
      const fetched = await bounded(Promise.all(paths.map(async (path, index) => {
        const response = await fetch(new URL(path, location.href));
        if (!response.ok || !response.headers.get("content-type")?.includes(expectedTypes[index])
            || !(await response.arrayBuffer()).byteLength) throw new Error("Could not load " + path);
        return path;
      })));

      checkpoint("local-storage");
      const storageKey = "__eclock_ci_probe";
      const previous = localStorage.getItem(storageKey);
      try {
        localStorage.setItem(storageKey, "check");
        if (localStorage.getItem(storageKey) !== "check") throw new Error("localStorage did not round-trip");
      } finally {
        if (previous === null) localStorage.removeItem(storageKey);
        else localStorage.setItem(storageKey, previous);
      }

      checkpoint("file-store-module");
      const moduleURL = new URL("./js/prayer/adhan-file-store.js", location.href).href;
      const { createAdhanFileStore, purgeLegacyAdhanFiles } = await bounded(import(moduleURL));
      await bounded((async () => {
        checkpoint("indexed-db-legacy");
        const legacyName = "eclock-adhan-files";
        const legacyDatabase = await new Promise((resolve, reject) => {
          const request = indexedDB.open(legacyName, 1);
          request.onupgradeneeded = () => request.result.createObjectStore("recordings");
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        try {
          await new Promise((resolve, reject) => {
            const transaction = legacyDatabase.transaction("recordings", "readwrite");
            transaction.oncomplete = resolve;
            transaction.onabort = () => reject(transaction.error ?? new Error("Legacy seed failed"));
            transaction.objectStore("recordings").put(new Blob(["retired"], { type: "audio/mpeg" }), ["madinah", "regular"]);
          });
        } finally {
          legacyDatabase.close();
        }
        if (!await purgeLegacyAdhanFiles(indexedDB)) throw new Error("The legacy adhan database was not deleted");
        if (typeof indexedDB.databases === "function" && (await indexedDB.databases()).some(db => db.name === legacyName)) {
          throw new Error("The legacy adhan database remains after purge");
        }

        checkpoint("indexed-db-write");
        const fileStore = createAdhanFileStore(indexedDB);
        if ((await fileStore.read("madinah")).regular !== null) throw new Error("A retired recording survived migration");
        try {
          await fileStore.write(storageKey, "regular", new Blob(["check"], { type: "audio/mpeg" }));
          checkpoint("indexed-db-read");
          const { regular } = await fileStore.read(storageKey);
          if (!regular || await regular.text() !== "check") throw new Error("IndexedDB Blob did not round-trip");
        } finally {
          checkpoint("indexed-db-cleanup");
          await fileStore.write(storageKey, "regular", null);
        }
      })(), 15_000);

      return {
        ok: true, phase: "complete", clockValue, version, build, origin, webKitOrigin, fetched,
        locale: document.documentElement.lang, localStorage: true, indexedDB: true,
        nativeDisplayFit: true, nativeHeaderControls: true, nativeAlarm: true, nativeAdhan: true,
        nativeGuidedAccessStatus: true, nativePhotoScreensaver: true, nativeAppControlsProtection: true,
        nativeScheduledAdhan: true, nativeScheduledAdhanLatencyMs: bundledOnset.latencyMs,
        nativeScheduledAdhanArmedLeadMs: bundledOnset.armedLeadMs,
        nativeScheduledAdhanProgressObservedMs: bundledOnset.progressObservedMs,
        nativeImportedScheduledAdhan: true, nativeImportedScheduledAdhanLatencyMs: importedOnset.latencyMs,
        nativeImportedScheduledAdhanArmedLeadMs: importedOnset.armedLeadMs,
        nativeImportedScheduledAdhanProgressObservedMs: importedOnset.progressObservedMs,
        nativeExpiredScheduledAdhanIgnored: true,
        nativeAnalogClock: true, nativeDisplayOrientation: true, nativeQuartzTick: true,
        nativeAstronomy: true
      };
    } catch (error) {
      return { ok: false, phase, origin, webKitOrigin, error: String(error) };
    }
    """#
    #endif
}

#if DEBUG
@MainActor
private final class SmokeTrace: NSObject, WKScriptMessageHandler {
    static let name = "eClockSmokePhase"
    static let shared = SmokeTrace()
    static let requested = ProcessInfo.processInfo.arguments.contains("--eclock-ci-smoke")
        || ProcessInfo.processInfo.environment["ECLOCK_SMOKE"] == "1"
    private static var stages: [String] = []
    static var lastStage: String? { stages.last }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, BundledWebHandler.owns(message.webView?.url),
              let stage = message.body as? String else { return }
        Self.mark("js-\(stage)")
    }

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
