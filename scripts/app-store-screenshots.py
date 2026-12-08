"""Capture the installed app on a 13-inch iPad simulator for App Store review."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import shutil
import struct
import subprocess
import time


ROOT = Path(__file__).resolve().parent.parent
SCENES = (
    ("01-digital", "digital", "classic"),
    ("02-classic", "analog", "classic"),
    ("03-instrument", "analog", "instrument"),
    ("04-railway", "analog", "railway"),
)
# Portrait sizes in Apple's 13-inch iPad App Store Connect screenshot specification.
PORTRAIT_SIZES = {(2064, 2752), (2048, 2732)}
REPORT_NAME = "eclock-app-store-capture.json"

# This code is appended only to the temporary simulator project's Swift source.
SWIFT_FIXTURE = r'''

#if DEBUG
@MainActor
private final class AppStoreCaptureFixture: NSObject, WKScriptMessageHandler {
    static func install(in controller: WKUserContentController) {
        guard let preferences = ProcessInfo.processInfo.environment["ECLOCK_CAPTURE_PREFERENCES"],
              let literal = try? JSONEncoder().encode(preferences) else { return }
        let json = String(decoding: literal, as: UTF8.self)
        controller.add(AppStoreCaptureFixture(), name: "eClockAppStoreCapture")
        controller.addUserScript(WKUserScript(source: #"""
        (() => {
          if (location.protocol !== "eclock:" || location.hostname !== "app") return;
          const report = (value) => window.webkit.messageHandlers.eClockAppStoreCapture.postMessage(value);
          const prefs = JSON.parse(\#(json));
          try {
            localStorage.setItem("eclock.preferences", JSON.stringify(prefs));
          } catch (error) {
            report({ error: String(error) });
            return;
          }
          const $ = (selector) => document.querySelector(selector);
          const display = (selector) => {
            const element = $(selector);
            const bounds = element?.getBoundingClientRect();
            return bounds?.width > 2 && bounds.height > 2;
          };
          const inspect = () => {
            const root = document.documentElement;
            if (!root) return {};
            const digit = /\p{Nd}/u;
            const analogNumbers = Array.from(document.querySelectorAll(".analog-number"))
              .filter((number) => number.getBoundingClientRect().width > 0);
            return {
              locale: root.lang,
              direction: root.dir,
              style: root.dataset.clockStyle,
              face: root.dataset.analogFace,
              portrait: root.dataset.ipadOrientation === "portrait" && innerHeight > innerWidth,
              digital: display("#clock-time") && digit.test($("#clock-value").textContent),
              analog: display("#analog-dial") && Boolean($(".analog-hand-second")?.style.getPropertyValue("--analog-angle")),
              analogNumbers: analogNumbers.length,
              dialTwelve: analogNumbers[0]?.textContent ?? "",
              calendar: Boolean($("#calendar-days [aria-current='date']")) && display("#calendar-secondary-heading"),
              prayers: display("#prayer-city-name") && display("#prayer-schedule")
                && Array.from(document.querySelectorAll("#prayer-schedule dd")).filter((time) => digit.test(time.textContent)).length === 6,
              clear: !$(".settings[open], dialog[open]"),
            };
          };
          const ready = (state) => state.locale === prefs.locale && state.style === prefs.display.clockStyle
            && state.face === prefs.display.analogFace && state.portrait && state.calendar && state.prayers && state.clear
            && (state.style === "digital" ? state.digital : state.analog);
          let attempts = 0;
          const waitForPaint = async () => {
            const observed = inspect();
            if (!ready(observed)) {
              if (++attempts < 200) setTimeout(waitForPaint, 150);
              else report({ error: "The expected portrait dashboard did not render", observed });
              return;
            }
            await document.fonts.ready;
            document.dispatchEvent(new Event("pointerdown"));
            requestAnimationFrame(() => requestAnimationFrame(() => report(inspect())));
          };
          setTimeout(waitForPaint, 0);
        })();
        """#, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "eClockAppStoreCapture", message.frameInfo.isMainFrame,
              BundledWebHandler.owns(message.frameInfo.request.url),
              let report = message.body as? [String: Any],
              let data = try? JSONSerialization.data(withJSONObject: report),
              let directory = try? FileManager.default.url(
                  for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: true
              ) else { return }
        try? data.write(to: directory.appendingPathComponent("eclock-app-store-capture.json"), options: .atomic)
    }
}
#endif
'''


def prepare(destination):
    if destination.resolve().is_relative_to(ROOT):
        raise ValueError("Capture sources must be staged outside the checkout")
    destination.mkdir(parents=True)
    for directory in ("app", "ios"):
        shutil.copytree(ROOT / directory, destination / directory)
    shutil.copy2(ROOT / "LICENSE", destination / "LICENSE")
    swift = destination / "ios/eClock/eClockApp.swift"
    source = swift.read_text()
    anchor = "        let scripts = configuration.userContentController\n"
    if source.count(anchor) != 1:
        raise ValueError("The WKWebView configuration changed; update the capture fixture anchor")
    install = "        #if DEBUG\n        AppStoreCaptureFixture.install(in: scripts)\n        #endif\n"
    swift.write_text(source.replace(anchor, anchor + install, 1) + SWIFT_FIXTURE)


def simctl(*args, output=False, env=None, timeout=60, check=True):
    result = subprocess.run(
        ["xcrun", "simctl", *args], check=check, env=env, timeout=timeout,
        text=True, stdout=subprocess.PIPE if output else None,
    )
    return result.stdout.strip() if output else None


def choose_simulator(devices_by_runtime):
    prefix = "com.apple.CoreSimulator.SimRuntime.iOS-"
    devices = []
    for runtime, entries in devices_by_runtime.items():
        if not runtime.startswith(prefix):
            continue
        version = tuple(map(int, runtime.removeprefix(prefix).split("-")))
        for device in entries:
            if device.get("isAvailable") and version >= (17,):
                devices.append((version, device["name"], device["udid"]))
    candidates = [candidate for candidate in devices if re.match(r"^iPad Pro\s*\(?13-inch\b", candidate[1])]
    if not candidates:
        models = ", ".join(sorted({name for _, name, _ in devices if name.startswith("iPad")}))
        raise RuntimeError(f"The runner has no available iPad Pro 13-inch simulator. Available iPads: {models}")
    return max(candidates)


def preferences(locale, style, face):
    arabic = locale == "ar-AE"
    return {
        "schemaVersion": 1,
        "locale": locale,
        "clock": {"timeZoneChoice": "Asia/Dubai", "showSeconds": True, "numberingSystem": "arab" if arabic else "latn"},
        "calendar": {
            "calendarSystem": "gregory-hijri", "firstWeekday": 6 if arabic else 0,
            "showWeekNumbers": True, "showDuror": True, "showPrayerTimes": True,
            "prayerCityId": "292223",
        },
        "display": {"clockStyle": style, "analogFace": face, "theme": "dark"},
    }


def wait_for_dashboard(report_path, locale, style, face):
    deadline = time.monotonic() + 45
    while not report_path.is_file():
        if time.monotonic() >= deadline:
            raise RuntimeError(f"WebKit did not report readiness for {locale}/{style}/{face}")
        time.sleep(0.15)
    report = json.loads(report_path.read_text())
    arabic = locale == "ar-AE"
    expected = {
        "locale": locale, "direction": "rtl" if arabic else "ltr", "style": style,
        "face": face, "portrait": True, "digital": style == "digital", "analog": style == "analog",
        "analogNumbers": 0 if style == "digital" else 4 if face == "instrument" else 12,
        "dialTwelve": "" if style == "digital" else "١٢" if arabic else "12",
        "calendar": True, "prayers": True, "clear": True,
    }
    if report != expected:
        raise RuntimeError(f"Unexpected WebKit dashboard for {locale}/{style}/{face}: {report}")


def png_size(data):
    if len(data) < 24 or data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        raise ValueError("The simulator capture is not a PNG")
    size = struct.unpack(">II", data[16:24])
    if size not in PORTRAIT_SIZES:
        raise ValueError(f"Simulator screenshot size {size} is outside the 13-inch portrait specification")
    return size


def capture(bundle, destination):
    with (bundle / "Info.plist").open("rb") as stream:
        info = plistlib.load(stream)
    if info.get("CFBundleSupportedPlatforms") != ["iPhoneSimulator"] or info.get("UIDeviceFamily") != [2]:
        raise ValueError("The capture requires an iPad-only simulator bundle")
    bundle_id = info["CFBundleIdentifier"]
    version, model, udid = choose_simulator(json.loads(simctl("list", "devices", "available", "--json", output=True))["devices"])
    runtime = ".".join(map(str, version))
    print(f"Capturing {model} on iPadOS {runtime}", flush=True)
    destination.mkdir(parents=True)
    images = []
    simctl("bootstatus", udid, "-b", timeout=240)
    try:
        simctl("status_bar", udid, "override", "--time", "9:41", "--dataNetwork", "wifi",
               "--wifiMode", "active", "--wifiBars", "3", "--batteryState", "unplugged", "--batteryLevel", "100")
        simctl("install", udid, str(bundle), timeout=150)
        container = Path(simctl("get_app_container", udid, bundle_id, "data", output=True))
        report_path = container / "Documents" / REPORT_NAME
        for locale in ("ar-AE", "en-US"):
            (destination / locale).mkdir()
            for name, style, face in SCENES:
                report_path.unlink(missing_ok=True)
                settings = json.dumps(preferences(locale, style, face))
                env = {**os.environ, "SIMCTL_CHILD_ECLOCK_CAPTURE_PREFERENCES": settings}
                simctl("launch", "--terminate-running-process", udid, bundle_id, env=env, timeout=270)
                wait_for_dashboard(report_path, locale, style, face)
                filename = f"{locale}/{name}.png"
                image = destination / filename
                simctl("io", udid, "screenshot", "--type=png", str(image))
                data = image.read_bytes()
                width, height = png_size(data)
                images.append({"file": filename, "width": width, "height": height, "sha256": hashlib.sha256(data).hexdigest()})
                print(f"Verified {filename} at {width} × {height}", flush=True)
    finally:
        simctl("status_bar", udid, "clear", check=False)
    metadata = {
        "sourceCommit": os.environ.get("GITHUB_SHA"),
        "version": info["CFBundleShortVersionString"], "build": info["CFBundleVersion"],
        "simulator": model, "iPadOS": runtime, "images": images,
    }
    (destination / "capture.json").write_text(json.dumps(metadata, indent=2) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    staging = commands.add_parser("prepare")
    staging.add_argument("destination", type=Path)
    screenshots = commands.add_parser("capture")
    screenshots.add_argument("bundle", type=Path)
    screenshots.add_argument("destination", type=Path)
    args = parser.parse_args()
    if args.command == "prepare":
        prepare(args.destination)
    else:
        capture(args.bundle, args.destination)


if __name__ == "__main__":
    main()
