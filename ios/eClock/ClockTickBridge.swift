import AudioToolbox
import AVFAudio
import CoreFoundation
import Foundation
import UIKit
import WebKit

@MainActor
final class ClockTickBridge: NSObject, WKScriptMessageHandler {
    static let name = "eClockClockTick"

    private struct Sound {
        let id: SystemSoundID
        let url: URL
    }

    private var sound: Sound?
    private var lastTickUptime: TimeInterval?

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == Self.name, message.body is NSNull, message.frameInfo.isMainFrame,
              Self.isClockPage(message.frameInfo.request.url), let webView = message.webView,
              Self.isClockPage(webView.url),
              webView.window?.windowScene?.activationState == .foregroundActive,
              !ForegroundAudioSession.isInUse, !AVAudioSession.sharedInstance().secondaryAudioShouldBeSilencedHint
        else { return }

        let now = ProcessInfo.processInfo.systemUptime
        guard lastTickUptime.map({ now - $0 >= 0.7 }) ?? true else { return }
        lastTickUptime = now
        guard let sound = sound ?? prepareSound() else { return }

        // System Sound Services leaves the shared session untouched and honors the user’s Sound Effects setting.
        AudioServicesPlaySystemSound(sound.id)

        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("--eclock-ci-smoke") {
            webView.evaluateJavaScript("window.__eClockClockTickReceipts = (window.__eClockClockTickReceipts ?? 0) + 1;",
                                       completionHandler: nil)
        }
        #endif
    }

    func releaseSound() {
        guard let sound else { return }
        self.sound = nil
        AudioServicesDisposeSystemSoundID(sound.id)
        try? FileManager.default.removeItem(at: sound.url)
    }

    private static func isClockPage(_ url: URL?) -> Bool {
        guard let url, BundledWebHandler.owns(url) else { return false }
        return ["", "/", "/index.html"].contains(url.path)
    }

    private func prepareSound() -> Sound? {
        let url = FileManager.default.temporaryDirectory
            .appendingPathComponent("eclock-quartz-\(UUID().uuidString).wav")
        do {
            try Self.waveform().write(to: url, options: .atomic)
        } catch {
            return nil
        }

        var id: SystemSoundID = 0
        guard AudioServicesCreateSystemSoundID(url as CFURL, &id) == kAudioServicesNoError else {
            try? FileManager.default.removeItem(at: url)
            return nil
        }
        let prepared = Sound(id: id, url: url)
        sound = prepared
        return prepared
    }

    private static func waveform() -> Data {
        let sampleRate: UInt32 = 24_000
        let sampleCount = Int(sampleRate) * 22 / 1_000
        let pcmBytes = UInt32(sampleCount * MemoryLayout<Int16>.size)
        var wave = Data("RIFF".utf8)
        wave.reserveCapacity(44 + Int(pcmBytes))

        func appendLittleEndian<Value: FixedWidthInteger>(_ value: Value) {
            var encoded = value.littleEndian
            withUnsafeBytes(of: &encoded) { wave.append(contentsOf: $0) }
        }

        appendLittleEndian(36 + pcmBytes)
        wave.append(contentsOf: "WAVEfmt ".utf8)
        appendLittleEndian(UInt32(16)) // PCM format chunk size.
        appendLittleEndian(UInt16(1)) // Linear PCM.
        appendLittleEndian(UInt16(1)) // Mono.
        appendLittleEndian(sampleRate)
        appendLittleEndian(sampleRate * 2)
        appendLittleEndian(UInt16(2)) // Bytes per sample frame.
        appendLittleEndian(UInt16(16))
        wave.append(contentsOf: "data".utf8)
        appendLittleEndian(pcmBytes)

        for frame in 0..<sampleCount {
            let elapsed = Double(frame) / Double(sampleRate)
            let phase = 2 * Double.pi * elapsed
            let attack = min(1, elapsed / 0.001)
            let release = min(1, Double(sampleCount - 1 - frame) / (0.002 * Double(sampleRate)))
            let resonance = 0.68 * sin(1_090 * phase) + 0.32 * sin(2_170 * phase)
            let sample = 0.14 * resonance * attack * exp(-240 * elapsed) * release
            appendLittleEndian(Int16((sample * Double(Int16.max)).rounded()))
        }
        return wave
    }
}
