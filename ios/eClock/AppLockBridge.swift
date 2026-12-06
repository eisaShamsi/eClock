import LocalAuthentication
import UIKit
import WebKit

@MainActor
final class AppLockBridge: NSObject, WKScriptMessageHandlerWithReply {
    static let name = "eClockAppLock"
    private static let preferenceKey = "eclock.controlsProtectionEnabled"

    static var protectionEnabled: Bool {
        UserDefaults.standard.bool(forKey: preferenceKey)
    }

    private enum Action: String {
        case status, enable, disable, lock, unlock
    }

    private struct Attempt {
        let id: UUID
        let action: Action
        let context: LAContext
        let reply: (Any?, String?) -> Void
        var authenticated = false
    }

    private weak var webView: WKWebView?
    private var unlocked = false
    private var revision = 0
    private var attempt: Attempt?

    func attach(to webView: WKWebView) {
        self.webView = webView
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(resignedActive),
                           name: UIApplication.willResignActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(enteredBackground),
                           name: UIApplication.didEnterBackgroundNotification, object: nil)
        center.addObserver(self, selector: #selector(becameActive),
                           name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    func detach() {
        NotificationCenter.default.removeObserver(self)
        endDocument()
        webView = nil
    }

    func sceneChanged(active: Bool, background: Bool) {
        if background { cancelAttempt() }
        if active {
            finishIfActive()
            publish()
        } else {
            lock()
        }
    }

    func endDocument() {
        cancelAttempt()
        lock()
    }

    @objc private func resignedActive(_ notification: Notification) {
        sceneChanged(active: false, background: false)
    }

    @objc private func enteredBackground(_ notification: Notification) {
        sceneChanged(active: false, background: true)
    }

    @objc private func becameActive(_ notification: Notification) {
        sceneChanged(active: true, background: false)
    }

    private func owns(_ url: URL?) -> Bool {
        guard BundledWebHandler.owns(url), let url else { return false }
        return url.path.isEmpty || url.path == "/" || url.path == "/index.html"
    }

    private var foregroundActive: Bool {
        webView?.window?.windowScene?.activationState == .foregroundActive
            && UIApplication.shared.applicationState == .active
    }

    private func state(result: String? = nil) -> [String: Any] {
        let enabled = Self.protectionEnabled
        var snapshot: [String: Any] = ["enabled": enabled, "locked": enabled && !unlocked, "revision": revision]
        if let result { snapshot["result"] = result }
        return snapshot
    }

    func publish() {
        guard let webView, owns(webView.url),
              let data = try? JSONSerialization.data(withJSONObject: state()),
              let value = String(data: data, encoding: .utf8) else { return }
        webView.evaluateJavaScript("""
        window.dispatchEvent(new CustomEvent("eclockapplockchange", { detail: \(value) }));
        """, completionHandler: nil)
    }

    private func lock() {
        guard unlocked else { return }
        unlocked = false
        revision += 1
        publish()
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.name == Self.name, message.frameInfo.isMainFrame,
              let webView, message.webView === webView, owns(message.frameInfo.request.url), owns(webView.url),
              let body = message.body as? [String: Any], let name = body["action"] as? String,
              let action = Action(rawValue: name) else {
            replyHandler(nil, "App controls authentication unavailable")
            return
        }

        if !foregroundActive { lock() }
        if action == .status {
            replyHandler(state(), nil)
            return
        }
        if action == .lock {
            cancelAttempt()
            lock()
            replyHandler(state(), nil)
            return
        }

        guard foregroundActive else {
            replyHandler(state(result: "unavailable"), nil)
            return
        }
        guard attempt == nil else {
            replyHandler(state(result: "busy"), nil)
            return
        }
        let enabled = Self.protectionEnabled
        let permitted = switch action {
        case .enable: !enabled
        case .disable: enabled && unlocked
        case .unlock: enabled && !unlocked
        case .status, .lock: false
        }
        guard permitted else {
            replyHandler(state(result: "denied"), nil)
            return
        }
        let reason = (body["reason"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
        authenticate(action, reason: reason, reply: replyHandler)
    }

    private func authenticate(_ action: Action, reason: String?, reply: @escaping (Any?, String?) -> Void) {
        let context = LAContext()
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) else {
            reply(state(result: "unavailable"), nil)
            return
        }
        let id = UUID()
        attempt = Attempt(id: id, action: action, context: context, reply: reply)
        let prompt = reason.flatMap { $0.isEmpty ? nil : String($0.prefix(180)) } ?? "Authenticate to manage eClock controls."
        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: prompt) { [weak self] success, error in
            let result: String? = if success {
                nil
            } else {
                switch (error as? LAError)?.code {
                case .userCancel, .appCancel, .systemCancel, .userFallback: "cancelled"
                case .authenticationFailed: "denied"
                default: "unavailable"
                }
            }
            Task { @MainActor in
                self?.completeAttempt(id, result: result)
            }
        }
    }

    private func completeAttempt(_ id: UUID, result: String?) {
        guard let current = attempt, current.id == id else { return }
        if let result {
            attempt = nil
            current.reply(state(result: result), nil)
            return
        }
        attempt?.authenticated = true
        // A system authentication sheet may briefly leave the scene inactive.
        // Commit success only after this scene becomes active again.
        finishIfActive()
    }

    private func finishIfActive() {
        guard foregroundActive, owns(webView?.url), let current = attempt, current.authenticated else { return }
        attempt = nil
        switch current.action {
        case .enable:
            UserDefaults.standard.set(true, forKey: Self.preferenceKey)
            unlocked = false
        case .disable:
            UserDefaults.standard.removeObject(forKey: Self.preferenceKey)
            unlocked = false
        case .unlock:
            unlocked = true
        case .status, .lock:
            return
        }
        revision += 1
        publish()
        current.reply(state(), nil)
    }

    private func cancelAttempt() {
        guard let current = attempt else { return }
        attempt = nil
        current.context.invalidate()
        current.reply(state(result: "cancelled"), nil)
    }
}
