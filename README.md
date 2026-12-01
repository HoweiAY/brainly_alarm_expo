# Brainly Alarm

A task-based alarm clock app built with **React Native** and **Expo**. To turn off an alarm, you must complete a cognitive or physical task — a memory game, math equations, or shaking your phone — before the sound stops.

> **Note:** This project is a **re-implementation of the original Brainly Alarm native Android app** (Kotlin/Jetpack Compose). The original repository is available at <https://github.com/HoweiAY/brainly-alarm>.

## About

Many people struggle to wake up due to **sleep inertia** — the grogginess and drowsiness experienced immediately after waking, which leads to disorientation, reduced performance, and oversleeping. Conventional alarm clocks do little to help: one tap and you're back to sleep.

Brainly Alarm's philosophy is that waking up should require just enough **mental (or physical) engagement** to bridge the gap between sleep and full alertness. By forcing you to complete a short task before the alarm silences, the app stimulates your brain, combats sleep inertia, and helps you start the day productive.

This repository is the **Expo-first re-implementation** of that original app. The authoritative product specifications for this port are in [`docs/`](docs/README.md); the original Kotlin source is reference-only.

## Features

- **Task-based alarm dismissal** — the alarm keeps sounding until you finish the configured task:
  - **Memory game** — watch a sequence of tiles light up on a grid, then repeat it in order (3×3 grid on Easy/Normal, 4×4 on Hard).
  - **Math equation** — solve randomly generated arithmetic equations; difficulty controls operand count, ranges, and operators.
  - **Shake phone** — physically shake the device a target number of times, detected via the accelerometer.
  - **Random** — Memory, Math, or Shake phone is picked at random each time the alarm rings, including after a snooze.
  - **None** — a plain alarm with no task.
- **Full alarm management** — create, edit, delete, and toggle multiple alarms from the home screen.
- **Flexible scheduling** — pick a time with the wheel picker and choose specific weekdays; leaving all days unselected rings every day.
- **Customizable tasks** — configure the number of rounds (1–5) and difficulty (Easy / Normal / Hard) per alarm.
- **Alarm sound support** — alarms play the device's default alarm tone; the data model and native player support custom audio URIs.
- **Snooze** — optional snooze that re-triggers the alarm after the user-configured duration (1–60 minutes, default 5).
- **Exact, wake-up alarms** — precise scheduling that wakes the device, with automatic re-arming after device reboot (Android, via a custom native module).
- **Alarm notifications & deep links** — a high-priority notification fires with the alarm; tapping it opens the full-screen ringing screen directly.
- **Local persistence** — all alarms are stored on-device in SQLite with versioned migrations.
- **User settings** — a dedicated Settings screen lets you tune app-wide preferences: auto-dismiss tasks after they time out, the snooze duration (in minutes), whether the Memory task tiles display numbers, the app display language, and a light/dark appearance toggle. Settings are persisted on-device via a dedicated Zustand store.
- **Localization (i18n)** — the entire UI, alarm editor, dismissal-task screens, and alarm notifications are localized via `i18next` + `react-i18next`. The app ships with **English** and **Traditional Chinese** (`zh-Hant`) and resolves the default language from the device locale (with `expo-localization`), falling back to English. Users can override the language from Settings, and the choice is persisted alongside the other user settings.

## Screenshots

### Menus

<div align="center">
  <img src="docs/images/screenshots/main_menu_1.jpg" width="360" alt="Brainly Alarm home screen showing the list of configured alarms with toggles and a button to create a new alarm" />
  <img src="docs/images/screenshots/create_alarm_menu_1.jpg" width="360" alt="Create alarm screen with a time wheel picker, weekday selector, task type, rounds and difficulty options" />
</div>

### Alarm dismissal tasks

<div align="center">
  <img src="docs/images/screenshots/memory_game_1.jpg" width="240" alt="Memory game task: a grid of tiles where a sequence lights up and must be repeated in order" />
  <img src="docs/images/screenshots/math_equation_1.jpg" width="240" alt="Math equation task: a randomly generated arithmetic equation that must be solved to stop the alarm" />
  <img src="docs/images/screenshots/phone_shaking_1.jpg" width="240" alt="Shake phone task: a progress indicator showing how many shakes remain to silence the alarm" />
</div>

## Tech Stack

| Layer            | Technology                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language         | TypeScript                                                                                                                                                                                  |
| Framework        | [Expo](https://expo.dev) SDK ~57 (managed workflow + dev client), React Native 0.86, React 19                                                                                               |
| Navigation       | [Expo Router](https://docs.expo.dev/router/introduction/) (file-based routing, route groups, full-screen modal alarm flow)                                                                  |
| State management | [Zustand](https://github.com/pmndrs/zustand) (+ Immer) — shared `alarmStore`, firing/registration stores                                                                                    |
| Persistence      | [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/) + [Drizzle ORM](https://orm.drizzle.team) (`drizzle-orm/expo-sqlite`), drizzle-kit migrations                              |
| Localization     | [`i18next`](https://www.i18next.com/) + [`react-i18next`](https://react.i18next.com/) + [`expo-localization`](https://docs.expo.dev/versions/latest/sdk/localization/) (English & 繁體中文) |
| Alarm scheduling | Custom Expo native module (`alarm-scheduler`) — Kotlin on Android (`AlarmManager`, wake-up broadcasts, boot receiver), Swift on iOS                                                         |
| Notifications    | Native Android `AlarmNotificationManager` + `expo-notifications` permission/listener APIs + deep links (`brainlyalarmexpo://alarm`)                                                         |
| Sensors          | `expo-sensors` (Accelerometer) for the shake task                                                                                                                                           |
| Math evaluation  | Built-in bounded arithmetic tokenizer (`+`, `-`, `*`; no dynamic evaluation)                                                                                                               |
| UI               | `@expo/ui`, Lucide icons (`@react-native-vector-icons/lucide`), Geist font family                                                                                                           |
| Testing          | Jest (unit tests for pure scheduling/task logic)                                                                                                                                            |
| Tooling          | ESLint (`eslint-config-expo`), Prettier, Husky + lint-staged, TypeScript                                                                                                                    |
| Builds           | [EAS Build](https://docs.expo.dev/build/introduction/) (cloud builds, profiles in [`eas.json`](eas.json)); GitHub Actions Android CI                                                        |

> **Note on iOS:** iOS does not allow third-party apps to schedule exact wake-up alarms, so alarm behavior is degraded there compared to Android. This is a platform limitation, not a bug.

On Android, `AlarmNotificationManager` is the single owner of the alarm notification channel and foreground notification. `AlarmSoundService` only manages foreground-service and audio-playback lifecycle. The TypeScript notification layer keeps localized copy separate from Expo side effects, delegates localized channel synchronization to the native module before requesting notification permission, and uses Expo listeners for notification receipt/response handling. Native boot and service paths resolve localized fallback copy from a locale-keyed map and default to English when the persisted language is missing or unsupported.

## Get Started

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS) and npm
- **Android:** Android Studio with the Android SDK and a JDK (for building the custom native module)
- **iOS:** macOS with Xcode and CocoaPods
- A physical device or emulator/simulator

> **Expo Go is not supported.** The app relies on a custom native module (`alarm-scheduler`), so you must use a [development build](https://docs.expo.dev/develop/development-builds/introduction/) via `expo run:android` / `expo run:ios`.

### Install

```bash
npm install
```

This also sets up Husky git hooks automatically (via the `prepare` script).

### Run the app

```bash
# Start the Metro dev server
npm start

# Build the native project and run on Android (device or emulator)
npm run android

# Build the native project and run on iOS (simulator or device, macOS only)
npm run ios
```

The first `expo run:*` invocation runs `expo prebuild` to generate the `android/` / `ios/` native projects, then compiles a dev client. Afterwards, use `npm start` and reload in the dev client for everyday development.

```bash
# Web preview (UI only — native alarm scheduling is unavailable)
npm run web
```

### Build the native module

The custom `alarm-scheduler` module lives in [`native/`](native/). Rebuild it after changing anything under `native/android/` (Kotlin sources, `build.gradle`, `AndroidManifest.xml`) or `native/ios/` (Swift sources, podspec):

```bash
# Build for both platforms (default), or pass android | ios | all
npm run build:native
npm run build:native android
npm run build:native ios

# Regenerate android/local.properties even if it already exists
npm run build:native android -- --overwrite-local-properties
```

The script runs `expo prebuild` if the native project directories are missing, then compiles just the module: `./gradlew :alarm-scheduler:assembleRelease` on Android, `pod install` on iOS. The module is auto-linked via `expo.autolinking.nativeModulesDir` in `package.json`, and its config plugin (`native/app.plugin.js`) is registered in `app.json`.

On Android, the script generates `android/local.properties` with the detected SDK path when the file is absent. An existing `android/local.properties` is preserved as-is by default; pass `--overwrite-local-properties` to regenerate it with the currently detected SDK location (e.g. after moving your Android SDK install).

### Android build troubleshooting

**`./gradlew clean` fails with a CMake error about a missing `@react-native-vector-icons/lucide` codegen directory.** With the new architecture enabled, the React Native gradle plugin generates an `Android-autolinking.cmake` that references each autolinked library's codegen output. `clean` deletes those codegen directories (via each library's own clean task) _before_ the app's `externalNativeBuildClean*` tasks re-run CMake configuration, which then fails on the now-missing paths. The [`plugins/withCxxCleanFix.js`](plugins/withCxxCleanFix.js) config plugin (registered in `app.json`) patches the generated `android/app/build.gradle` to delete the `.cxx` cache before any `externalNativeBuildClean*` task runs, making the CMake clean a no-op. This is applied automatically by `expo prebuild`.

If `clean` still fails with a Windows file-lock error on lint-cache jars (a Gradle daemon holding them open), stop the daemons first:

```bash
./gradlew --stop
./gradlew clean
```

**`./gradlew :app:assembleRelease` fails with the same CMake error on a fresh checkout.** The lucide library's codegen output is generated on demand by its own Gradle tasks, not the app's. A normal `assembleRelease` triggers it via `preBuild`, but if the build is interrupted or the directory was deleted manually, run the library's codegen tasks directly:

```bash
./gradlew :react-native-vector-icons_lucide:generateCodegenSchemaFromJavaScript :react-native-vector-icons_lucide:generateCodegenArtifactsFromSchema
```

### Build with EAS (cloud)

The project is linked to an EAS project ([`extra.eas.projectId`](app.json)) and can be built in the cloud with [EAS Build](https://docs.expo.dev/build/introduction/). Because the generated `android/` / `ios/` directories are gitignored and never uploaded, EAS runs `expo prebuild` on the build worker — the `alarm-scheduler` module is auto-linked and both config plugins (`native/app.plugin.js`, `plugins/withCxxCleanFix.js`) apply exactly as they do locally, so no EAS-specific native configuration is required.

Prerequisites: `npm install --global eas-cli`, then `eas login`. Three Android build profiles are defined in [`eas.json`](eas.json):

| Profile       | Output                                      | npm script                          |
| ------------- | ------------------------------------------- | ----------------------------------- |
| `development` | Dev-client APK (internal distribution)      | `npm run eas-build:android:dev`     |
| `preview`     | Installable release APK (internal)          | `npm run eas-build:android:preview` |
| `production`  | Release AAB, auto-incremented `versionCode` | `npm run eas-build:android:prod`    |

```bash
# Example: build an installable release APK on EAS
npm run eas-build:android:preview
```

Notes:

- `appVersionSource` is `remote`, so EAS owns the Android `versionCode`; the `production` profile auto-increments it. `expo.version` in `app.json` remains the user-facing version string.
- Android credentials are managed remotely — EAS generates and stores the upload keystore on the first build.
- Every profile sets `HUSKY=0` in `env` — `npm ci` on the build worker runs the `prepare: husky` script inside a git-less tarball, which fails without it.
- **iOS Simulator builds are available as unsigned artifacts** — no code signing or Apple Developer account needed. Two iOS profiles are defined: `development-simulator` (dev client) via `npm run eas-build:ios:dev` and `preview-simulator` (installable build) via `npm run eas-build:ios:preview`. `bundleIdentifier` (`com.howeiay.brainlyalarm`, shared with the Android `package`) is already configured. **Signed device builds are still not set up** — they require an Apple Developer account and provisioning.

### Database migrations

The schema is defined in [`src/data/schema.ts`](src/data/schema.ts) and managed with drizzle-kit. After editing the schema:

```bash
# Generate a new SQL migration into drizzle/
npm run db:generate
```

Migrations are applied automatically at app startup by `src/data/db.ts`. Include the generated `drizzle/` artifacts when committing schema changes.

### Test, lint, and typecheck

```bash
# Run the Jest unit tests (test/)
npm test

# Lint with ESLint
npm run lint

# Typecheck
npx tsc --noEmit

# Format with Prettier
npm run format
```

### Dependency security auditing

Pull requests are scanned by the [`Dependency review`](.github/workflows/dependency-review.yml) workflow (`actions/dependency-review-action`). It compares the dependency changes in the PR (including `package-lock.json`) against the GitHub Advisory Database.

- **Trigger:** `pull_request_target` (`opened`, `synchronize`, `reopened`, `edited`). The workflow checks out only the **base** commit (`persist-credentials: false`) and never executes PR code, so the elevated token is safe for fork PRs. Do not add steps that build, install, or run PR-supplied code.
- **Permissions:** `contents: read`, `pull-requests: write` (to post the summary comment).
- **Failure policy:** the check fails on any newly introduced **critical**-severity vulnerability in `development`, `runtime`, or `unknown` scopes.
- **Output:** a summary comment is always posted on the PR.

Local checks and remediation:

```bash
# List known vulnerabilities in the installed tree
npm audit

# Production dependencies only
npm audit --omit=dev
```

When an advisory affects a transitive dependency, pin the patched version through the `overrides` block in `package.json` (currently `decode-uri-component`, `image-size`, `query-string`, `shell-quote`) and regenerate `package-lock.json`. Pins that break compatibility need a shim; see the `decode-uri-component` CommonJS bridge in `metro.config.js` / `shims/`. Prefer removing a vulnerable dependency over pinning it (e.g. `expr-eval` was replaced by the built-in arithmetic tokenizer in `src/tasks/mathEquation.ts`).

### All scripts

| Script                              | Description                                                                                                                                              |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm start`                         | Start the Expo dev server (Metro)                                                                                                                        |
| `npm run android`                   | Prebuild (if needed), build, and run the app on Android                                                                                                  |
| `npm run ios`                       | Prebuild (if needed), build, and run the app on iOS                                                                                                      |
| `npm run web`                       | Start a web preview (no native alarm scheduling)                                                                                                         |
| `npm test`                          | Run Jest unit tests                                                                                                                                      |
| `npm run lint`                      | Run ESLint                                                                                                                                               |
| `npm run format`                    | Format the codebase with Prettier                                                                                                                        |
| `npm run db:generate`               | Generate Drizzle SQL migrations from `src/data/schema.ts`                                                                                                |
| `npm run build:native [platform]`   | Compile the `alarm-scheduler` native module (`android`, `ios`, or `all`; add `-- --overwrite-local-properties` to regenerate `android/local.properties`) |
| `npm run eas-build:android:dev`     | EAS cloud build, `development` profile (dev-client APK, internal distribution)                                                                           |
| `npm run eas-build:android:preview` | EAS cloud build, `preview` profile (installable release APK, internal distribution)                                                                      |
| `npm run eas-build:android:prod`    | EAS cloud build, `production` profile (AAB, auto-incremented `versionCode`)                                                                              |
| `npm run eas-build:ios:dev`         | EAS cloud build, `development-simulator` profile (unsigned iOS Simulator dev-client build)                                                               |
| `npm run eas-build:ios:preview`     | EAS cloud build, `preview-simulator` profile (unsigned iOS Simulator build)                                                                              |

## Project Structure

```
brainly_alarm_expo/
├── app.json                  # Expo config (plugins, scheme, icons, app IDs, EAS project link)
├── eas.json                  # EAS Build profiles (development / preview / production)
├── package.json              # Dependencies and npm scripts
├── drizzle.config.ts         # drizzle-kit config (SQLite / expo driver)
├── babel.config.js           # babel-plugin-inline-import (.sql migrations)
├── metro.config.js           # Metro config (adds .sql to sourceExts)
├── jest.config.js            # Jest config
│
├── src/
│   ├── app/                  # Expo Router routes (file-based)
│   │   ├── _layout.tsx       #   Root stack, store init, deep-link handling
│   │   ├── (main)/           #   Main group: home (alarm list), create/edit alarm,
│   │   │                     #     and settings
│   │   └── (alarm)/          #   Alarm group (full-screen modal): ringing screen
│   │       └── tasks/        #     Memory game, math equation, shake screens
│   ├── alarms/               # Alarm scheduling domain logic (native module facade,
│   │                         #   weekly triggers, snooze, conflicts, sound)
│   ├── components/           # Reusable UI (AlarmCard, CreateAlarmForm,
│   │                         #   TimeWheelPicker, WeekdayTextButton, settings rows, ...)
│   ├── data/                 # Persistence: Drizzle schema, db + migrations runner,
│   │                         #   conversions, constants, types
│   ├── hooks/                # Shared hooks (useAlarmDismissal, useAlarmNotifications, ...)
│   ├── i18n/                 # Localization: i18next instance, device-language resolver,
│   │                         #   supported-language catalog, locale resources (en, zh-Hant)
│   ├── notifications/        # Pure localized copy + notification runtime integration
│   ├── settings/             # User-settings helpers (snooze parsing/clamping,
│   │                         #   normalization to UserSettings defaults)
│   ├── store/                # Zustand stores (alarmStore, alarmFiringStore,
│   │                         #   alarmRegistrationsStore, settingsStore)
│   ├── tasks/                # Pure, testable dismissal-task logic + React hooks
│   ├── theme/                # Colors, spacing, radii, typography
│   └── utils/                # Time helpers
│
├── native/                   # Custom "alarm-scheduler" Expo native module
│   ├── android/              #   Kotlin: scheduler/receivers, notification manager,
│   │                         #   localized fallback copy, foreground sound service
│   ├── ios/                  #   Swift: AlarmSchedulerModule
│   └── app.plugin.js         #   Expo config plugin
│
├── plugins/                  # Project Expo config plugins
│   └── withCxxCleanFix.js     #   Patches android/app/build.gradle to fix
│                             #   `gradlew clean` on the new architecture
│
├── drizzle/                  # Generated SQL migrations + metadata
├── test/                     # Jest unit tests
├── scripts/                  # Build tooling (build-native-module.js)
├── assets/                   # Fonts (Geist), icons, splash images
├── android/                  # Prebuilt native Android project (generated)
└── docs/                     # Product & architecture specifications (source of truth)
    └── images/               #   Media assets (screenshots, diagrams)
        └── screenshots/      #   App screenshots featured in the README
```

## Documentation

The [`docs/`](docs/README.md) folder contains the authoritative specifications for this app — the data layer, scheduling system, navigation/UI architecture, dismissal-task state machines, sound/notifications, and the React Native migration guide. The [`docs/images/`](docs/images/) folder holds the media assets referenced by the specs and the README (notably the app screenshots in `docs/images/screenshots/`). Read the relevant doc before modifying a subsystem.

## License

See [LICENSE](LICENSE).
