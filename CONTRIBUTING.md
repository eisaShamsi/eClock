# Contributing to eClock

The engineering foundation defines the requirements, architecture, traceability, and test plan. Read the engineering instructions and the approved requirements before proposing changes. [AGENTS.md](AGENTS.md) · [SRS](docs/SRS.md) · [Foundation review](docs/FOUNDATION-REVIEW.md) · [Roadmap](docs/ROADMAP.md)

## Branches and reviews

1. Create a dedicated branch from the current `main`, or use a fork if you lack write access. Keep the branch focused on one reviewable change.
2. Link the applicable requirement IDs in the pull request. When a proposal would add or change a requirement, explain the impact and seek the project owner's approval before implementing it.
3. Use logical commits and describe the behavior or documentation that changed. Open a pull request against `main` and record the verification performed, the results, and any outstanding checks.
4. Address review findings on the feature branch. Merging requires the project owner's approval.

Keep direct commits off `main` and preserve shared branch history. For documentation changes, check links, terminology, and applicable requirement and test references. Keep tests and traceability in sync with the implemented behavior. Record the hardware, OS and app version when reporting target-device results, and identify whether the check used Safari or the Home Screen app. Use the device acceptance plan before making a compatibility claim. [Design](docs/SDD.md) · [Traceability](docs/REQUIREMENTS-TRACEABILITY.md) · [Test plan](docs/TEST-PLAN.md)

## Local application checks

Run the unit suite with Node.js 24 LTS.

```sh
npm test
```

For manual browser checks, serve the application directory over HTTP.

```sh
python3 -m http.server 5173 --bind 127.0.0.1 --directory app
```

Open [the local app](http://127.0.0.1:5173/) and use the settings to switch time format, seconds, display time zone, and numerals. Try both calendars, change the first weekday, browse another month or year, and return to Today. Check each layout and theme in portrait and landscape with standard and large text. Reload to check the saved preferences.

## Localization, identity, and licensing

Use UTF-8 and BCP 47 locale tags, group translated messages in locale resources, and test the affected writing directions, typography, formatting, and offline availability. Arabic remains the default, and translated locales are listed as supported after review and verification. [Language policy](docs/LANGUAGE-POLICY.md)

Preserve the official founder attribution and credit contributions separately. Submit work you have permission to share and respect the eClock MIT license and applicable third-party notices. [Official identity](docs/IDENTITY.md) · [Authors](AUTHORS.md) · [MIT license](LICENSE)

## Founding attribution

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.
