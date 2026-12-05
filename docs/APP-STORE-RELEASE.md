# eClock App Store release plan

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

The planned release targets iPad only and requires iPadOS 17 or later. The acceptance matrix includes a legacy iPad Pro on iPadOS 17.7.11 and an iPad on a newer supported release. The Xcode target uses bundle identifier `ae.eisashamsi.eclock`. The owner supplied a screenshot confirming the TestFlight upload of `0.5.0 (2)`. The current candidate is `0.5.0 (3)`. Its signed archive, TestFlight upload and full physical iPad acceptance require build-specific evidence. The public App Store release remains pending.

For build 3, verify the balanced layout and the temporary dark theme used by Automatic dimming below 35% device brightness. Confirm that reaching the threshold or turning the feature off restores the saved theme. [Layout checks](TEST-PLAN.md#t-ui-002) · [Dimming checks](TEST-PLAN.md#t-ui-009)

## Application package

- Configure the native target for iPad only with a deployment target of 17.0. Verify device-family and deployment settings in the built archive. Use the accepted Xcode and Apple SDK versions for the upload date while keeping the deployment target at 17.0. [Apple upload requirements](https://developer.apple.com/news/upcoming-requirements/)
- Package the shared `app/` clock and calendar engine with the native application and render it in `WKWebView`. The Xcode project bundles the `app/` folder and the MIT license. The `eclock://app` origin serves the bundled HTML, JavaScript, styles, fonts, locale packs, calendar data, city catalog, audio and credits. Verify that keeping this origin stable preserves preferences and imported audio across launches and signed upgrades. A newly installed app must launch and display essential resources with networking disconnected from its first launch. The development browser harness has its own cache tests.
- Use app-bundle version and build metadata in Settings → About. Verify the Home Screen icon and app display name, the centered UAE flag with its original orientation in RTL and LTR, and exact founder attribution. Track the archive, version, build number, and source commit together. [Software design](SDD.md#offline-and-release)
- Present location permission only for the optional on-device prayer and Suhail calculations. Verify denied access leaves city selection and the Liwa reference usable. Store settings and imported recordings on the device and allow removing added recordings. Keep the shipped recording credits and source licenses visible offline. Verify there are no data uploads, trackers, or runtime service dependencies in the archive. [Privacy policy](PRIVACY.md) · [Recording credits](../app/assets/audio/credits.html)

## Signing and TestFlight

On macOS with Xcode installed, build the unsigned simulator app from the repository root. Open `ios/eClock.xcodeproj` with the shared `eClock` scheme to run on an iPad simulator. [Simulator build and smoke workflow](../.github/workflows/ios-build.yml)

```sh
xcodebuild -project ios/eClock.xcodeproj -scheme eClock \
  -configuration Debug -destination 'generic/platform=iOS Simulator' \
  CODE_SIGNING_ALLOWED=NO build
```

1. On macOS, use Xcode to build the iPad-only app and verify the archive's product name, identifier, version, build number, deployment target, device family, permissions, bundled files, and applicable privacy manifest declarations. Review the archive's network and local-storage behavior before signing. [Apple privacy manifests](https://developer.apple.com/documentation/bundleresources/privacy_manifest_files)
2. The owner needs access to an Apple Developer Program team with an available explicit App ID and App Store Connect permissions to create the app record and upload a signed build. Configure signing for that team without committing credentials, certificates, or provisioning files. [Apple program enrollment](https://developer.apple.com/programs/enroll/) · [App Store Connect app record](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/)
3. Validate and upload the signed archive to TestFlight after the owner enables distribution. Test installation on physical iPads, including the first-ever offline launch after the TestFlight install has completed. Exercise rotation, VoiceOver, keyboard and touch, offline features, audio, permissions, preferences, local files, and an update across two builds. Record the 72-hour disconnected foreground run on the legacy target. [TestFlight](https://developer.apple.com/testflight/) · [Acceptance plan](TEST-PLAN.md#evidence-and-release-workflow)

### First internal test on iPad

1. Verify the candidate commit in the **iPad device Release** CI check. It builds for the `iphoneos` SDK and verifies the arm64 executable, iPad-only device family, iPadOS 17.0 minimum, and contents of the Release bundle before signing. Record its run alongside the simulator evidence. [iPad build workflow](../.github/workflows/ios-build.yml)
2. Register the explicit App ID and create the iOS app record in App Store Connect with the same bundle identifier as the eClock target. In Xcode, choose the owner’s Apple Developer team in **Signing & Capabilities**, select the generic device destination, and choose **Product → Archive**. Upload the signed archive through **Distribute App** in Organizer. Use **TestFlight Internal Only** when the archive is solely for internal testing. Use the regular App Store Connect upload when the same archive may be used for later distribution. [Apple app record](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/) · [Apple beta distribution tutorial](https://developer.apple.com/tutorials/develop-in-swift/test-your-beta-app)
3. Once Apple processes the build, complete any required build information and add it to an internal TestFlight group containing the owner. Accept the invitation on iPad, complete the installation, and then disconnect Wi‑Fi and cellular before opening eClock from its icon for the first time. Verify the version in About and record the exact device model and iPadOS version with the results. [Apple internal testing](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers) · [Offline launch procedure](TEST-PLAN.md#t-sys-001)

## Store listing and review

- Prepare the iPad description, screenshots, age-rating answers, support URL and App Review notes. On review, show the complete offline workflow, including calendars, preferences, prayer and adhan controls, and Dirat Al-Duror. Explain which optional controls ask for location or accept a local file. App Store acceptance is determined by Apple. [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- In App Store Connect, turn off availability for Apple silicon Macs and for Apple Vision Pro. Verify both settings in the app record before submission so the public listing remains iPad-only. The Xcode target also disables Mac Catalyst, Designed for iPad on Mac, and Designed for iPad on visionOS. [Apple silicon Mac availability](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/manage-availability-of-iphone-and-ipad-apps-on-macs-with-apple-silicon/) · [Apple Vision Pro availability](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/manage-availability-of-iphone-and-ipad-apps-on-apple-vision-pro/)
- Use the publicly readable privacy policy document from the repository's default branch as the privacy-policy URL, once that URL has been verified while signed out. Use the public GitHub Issues page for support. The app includes the privacy policy in Settings → About, and accessible offline recording credits are separate. [Privacy policy source](PRIVACY.md) · [Support](https://github.com/eisaShamsi/eClock/issues)
- Answer App Store Connect privacy questions based on the signed build and any embedded dependencies. The design performs computation locally and sends no personal data. Confirm that outcome from the final archive and observed network activity before making a store privacy assertion. Verify links, localized listing, rights for recordings, and app review notes. Submit the accepted archive for review only after the owner approves submission. [App Store privacy details](https://developer.apple.com/app-store/app-privacy-details/)
