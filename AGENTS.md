# Brainly Alarm — Expo Re-implementation

## Project

Brainly Alarm is an Alarmy-style task-based alarm clock. The user must complete a cognitive/physical task (Memory game, Math equation, Phone shake, or None) before an alarm stops sounding. Originally a Kotlin/Jetpack Compose Android app; this repo is the **Expo-first** re-implementation (React Native via **Expo Router**, SDK ~57, RN 0.86, React 19).

Read the exact versioned Expo docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

## Spec Docs

Authoritative specifications live in `docs/`:

- `01-project-overview.md` — product, features, original Kotlin structure, Expo stack mapping.
- `02-data-layer-and-persistence.md` — `Alarm` entity, DAO/store API, TypeScript sketch, migration notes.
- `03-alarm-scheduling-system.md` — `AlarmManager` scheduling, firing, cancel/snooze, weekly reschedule, native-module API.
- `04-navigation-and-ui-architecture.md` — NavHost graph, route catalog, per-screen specs, ViewModel/UiState contracts, Expo Router file tree.
- `05-dismissal-tasks.md` — Memory/Math/Shake/None state machines, difficulty tables, edge cases.
- `06-sound-notifications-and-platform-utils.md` — `AlarmSoundManager`, custom audio picker, notification channel, TypeConverter, exp4j, sensors, permissions.
- `07-react-native-migration-guide.md` — library stack, native-module surface, project structure, data model (TS), phased plan, risks.

Always read the relevant `docs/` section before implementing a subsystem; the docs are the source of truth, not the original Kotlin code.

## Tech Stack (target)

- **Framework:** Expo managed workflow + dev-client (custom native module required).
- **Navigation:** `expo-router` (file-based). Route groups `app/(main)/` and `app/(alarm)/`, each with `_layout.tsx`.
- **State:** Zustand (+ immer). One shared `alarmStore`, plus per-screen `homeStore` / `createAlarmStore` mirroring the Kotlin `ViewModel`/`StateFlow` contracts. A shared `settingsStore` persists `UserSettings` (one JSON row in the `settings` SQLite table), including `colorScheme`.
- **Theming:** light/dark mode via `src/theme/`. `colors.ts` holds `darkColors` (default) and `lightColors` (same `Colors` shape). `index.ts` exposes `useTheme()` (selects the active `Theme` from `settings.colorScheme`) and `createThemedStyles(factory)` (memoized `StyleSheet` from `theme.colors`). Screens/components must read colors through `useTheme()`/`createThemedStyles` — no hardcoded color literals. The root `src/app/_layout.tsx` applies the scheme platform-wide (`Appearance.setColorScheme` + `SystemUI.setBackgroundColorAsync`) and sets `StatusBar` style from the scheme.
- **Persistence:** `expo-sqlite` via Drizzle ORM (`drizzle-orm/expo-sqlite`); drizzle-kit migrations in `drizzle/` — after editing `src/data/schema.ts` run `npm run db:generate` and include the generated artifacts when committing the schema change is requested. Store `days` as **JSON** (Drizzle `json` column mode), never CSV. `babel.config.js` exists only for `babel-plugin-inline-import` (`.sql` inlining for Drizzle migrations) and `metro.config.js` adds `sql` to `sourceExts`; do not re-add decorator plugins.
- **Native module build:** Run `npm run build:native` (`scripts/build-native-module.js`) to compile the custom `alarm-scheduler` Expo module at `native/`. Accepts an optional platform argument (`android`, `ios`, or `all` — default `all`). The script first runs `expo prebuild --platform <p> --no-install` if the native project directories (`android/`, `ios/`) don't exist. For **Android**, it invokes `./gradlew :alarm-scheduler:assembleRelease` in the generated `android/` directory, compiling only the alarm-scheduler library (not the full app). It also generates `android/local.properties` (with the detected SDK path) only when the file is absent — an existing file is preserved by default; pass `--overwrite-local-properties` to regenerate it (e.g. after moving the Android SDK). For **iOS**, it runs `pod install` in the generated `ios/` directory (falling back to an rbenv Ruby that provides CocoaPods when the active Ruby does not) and then compiles the `AlarmScheduler` scheme with `xcodebuild` against the generated workspace. Run this after making changes to any file under `native/android/` (Kotlin sources, `build.gradle`, `AndroidManifest.xml`) or `native/ios/` (Swift sources, `AlarmScheduler.podspec`) to verify the module compiles before a full `expo run:android`/`expo run:ios`. The `native/` module is auto-linked via `expo.autolinking.nativeModulesDir: "./native"` in `package.json` and its config plugin (`native/app.plugin.js`) is registered in `app.json`. A second config plugin (`plugins/withCxxCleanFix.js`) patches the generated `android/app/build.gradle` so `./gradlew clean` doesn't break CMake on the new architecture (it deletes `.cxx` before `externalNativeBuildClean*` runs); it is also registered in `app.json` and applied by `expo prebuild`.
- **EAS Build:** `eas.json` profiles: `development` (dev client APK), `preview` (internal-distribution APK), `production` (AAB, `autoIncrement` with remote `appVersionSource`). Build via the npm scripts `npm run eas-build:android:dev` / `eas-build:android:preview` / `eas-build:android:prod` (thin wrappers over `eas build --platform android --profile <p>`); EAS runs `expo prebuild` in the cloud (the generated `android/`/`ios/` dirs are gitignored and never uploaded), so autolinking resolves `native/` exactly as locally — no extra native-module config needed. Every profile sets `env.HUSKY=0` because `npm ci` on EAS runs the `prepare: husky` script in a git-less tarball, which fails without it. App IDs are `com.howeiay.brainlyalarm` (Android `package` + iOS `bundleIdentifier`); iOS EAS builds are limited to the unsigned `development-simulator`/`preview-simulator` profiles (`ios.simulator: true`, no code signing — no Apple Developer account), built via `npm run eas-build:ios:dev` / `eas-build:ios:preview`, and signed iOS profiles remain deferred.
- **Alarm scheduling:** custom Expo native module for exact, wake-up, recurring alarms (iOS has no exact alarms — degraded UX is expected and must be documented). Android `AlarmNotificationManager` is the single owner of channel/foreground-notification construction; `expo-notifications` handles permission checks and iOS received/response listeners.
- **Sound:** native `AlarmSoundService` loops Android playback with `AudioAttributes.USAGE_ALARM` and keeps it alive as a foreground media-playback service. The shared native module exposes `playAlarmSound` / `stopAlarmSound`; iOS uses looping `AVAudioPlayer` playback after activation (including a bundled fallback sound when no custom sound is selected), but retains degraded foreground-only playback because exact background alarm execution is unavailable.
- **Audio picking:** `expo-document-picker` + `expo-file-system` copy to sandbox (fixes the persisted-URI bug from doc 06 §2.3).
- **Sensors:** `expo-sensors` `Accelerometer` for the shake task (recalibrate the 11 m/s² threshold).
- **Date/time:** `dayjs` (prioritized over native `Date`).
- **Math evaluation:** hand-written tokenizer or sanitized `Function("return " + expr)` with `/^[\d+\-*\s]+$/` allow-list. Never `eval` arbitrary input.

## Data Model

`Alarm` is the single persisted entity. See `docs/02` §1 and `docs/07` §5 for the full TypeScript interface. Key fields: `id` (auto-increment), `days: Weekday[]` (`[]` ⇒ every day at schedule time), `hour/minute` (24-hour internally), `task: AlarmTask` (`"Memory"|"Math"|"Shake phone"|"Random"|"None"`; `TaskType` is the concrete subset without `"Random"`), `rounds` 1–5, `difficulty: "Easy"|"Normal"|"Hard"`, `sound` (`"Default"` or sandbox `file://` URI), `snooze`, `enabled`. Weekday/task/difficulty constants live in `src/data/constants.ts` (`taskTypes` = concrete tasks, `alarmTasks` = picker order including `"Random"`).

**Random task:** `"Random"` is resolved to a concrete task (never `"None"`) in JS at fire time, once per trigger, inside `alarmFiringStore.setActive()` via `resolveActiveSnapshot()` (`src/alarms/activeSnapshot.ts`) and `resolveAlarmTask()` (`src/tasks/randomTask.ts`). The firing alarm is an `ActiveAlarmSnapshot` with a `resolvedTask`, which UI and routing must use. Scheduled payloads must keep the configured task (`"Random"`): strip `resolvedTask` with `toScheduledSnapshot()` before scheduling so every snooze or weekly trigger draws again. See `docs/05` §7.

`UserSettings` is the single persisted preferences object (one JSON row in the `settings` SQLite table, read/written via `src/data/userSettings.ts`, normalized by `src/settings/userSettings.ts`). Fields: `autoDismissEnabled`, `snoozeMinutes` (1–60, default 5), `showTileNumbers`, `language` (`"en"`|`"zh-Hant"`), `colorScheme` (`"dark"` default | `"light"`). Defaults live in `DEFAULT_USER_SETTINGS` (`src/data/constants.ts`). The `colorScheme` field drives the theme system (see Tech Stack → Theming).

## Implementation Guidelines for LLMs

1. **Read the docs first.** Before touching a subsystem, read the matching `docs/0X-*.md` section and `docs/07` (migration guide). Note that the original Kotlin source is **not** vendored in this repo; it lives at **https://github.com/HoweiAY/brainly-alarm** (under `app/src/main/java/com/example/alarmapp/`) and is reference-only. Cross-check against that upstream repository when needed.
2. **Follow the planned structure.** Use the Expo Router file tree in `docs/04` §7.1 and the `src/` layout in `docs/07` §3. Non-route code goes in `src/`, not `app/`.
3. **Mirror the contracts, not the code.** Reproduce the data API, UiState fields, scheduling invariants, and dismissal-task state machines exactly. Port ViewModel/StateFlow to Zustand stores; port `LiveData` to subscription-based reactivity.
4. **Centralize CRUD.** All data access goes through a shared Zustand `alarmStore` (optionally backed by a persistence layer); UI components never touch SQL or storage directly.
5. **Native module is required for scheduling.** No Expo library gives exact wake-up recurring alarms. Build `AlarmSchedulerModule` per `docs/03` §10.1 and `docs/07` §2.1; reuse the `"${alarmId}${weekday}".hashCode()` scheduling-identifier scheme. Replicate the stale-alarm guard (`today == day && hour == currentHour && minute == currentMinute || isSnoozed`).
6. **Fix known bugs in the port:**
   - Store `days` as JSON (not CSV) — `docs/06` §4.
   - Copy picked audio to the sandbox; store `file://` URI — `docs/06` §2.3.
   - Implement boot re-arming (persist enabled alarms; re-register on device reboot) — `docs/03` §9.
   - Design a real SQLite migration runner; do not use destructive fallback — `docs/02` §8.
   - Fix the shake-task off-by-one (decrement-then-check) or document it — `docs/05` §3.3.
7. **Dismissal tasks are pure and testable.** Put game-loop/equation/shake logic in `src/tasks/` as pure functions; screens just render state. Keep difficulty→grid-size/operand-count tables identical to `docs/05`.
8. **Shared completion handler.** Use one `useAlarmDismissal()` hook wrapping `stopAlarmSound()` + delivered-notification cleanup; every task calls it. Do not add a native dismissed callback/event.
9. **Alarm flow is modal.** The `(alarm)` group uses `presentation: 'fullScreenModal'`. Task completion calls `router.dismissTo('/(main)')` (not `router.back()`) to discard the alarm stack, mirroring the original `onAlarmDismissed` clear-top behavior.
10. **Permissions:** request exact-alarm (`SCHEDULE_EXACT_ALARM`, Android 12+), `POST_NOTIFICATIONS`, and audio-picker access at runtime. See `docs/06` §7.
11. **Use dayjs for all date/time operations.** Prefer `dayjs` over native `Date` in production code (`src/**`). Use `dayjs().valueOf()` in place of `Date.now()` for epoch-millis timestamps, and type time values as `Dayjs` (e.g. `computeNextAlarm`'s `now` argument). dayjs instances are immutable — create fresh `dayjs()` instances (e.g. inside interval callbacks) rather than mutating shared ones. Keep epoch-millis `number` at the native scheduler boundary (e.g. `nextWeeklyTriggerTime`), since platform-native Kotlin/Swift code cannot use dayjs.
12. **Don't add comments** unless asked. Match existing code style.
13. **Verify before declaring done.** Run `npm run lint` and typecheck (`npx tsc --noEmit`) after non-trivial changes. Prefer unit tests for pure logic (`mathEquation`, `memoryGame`, `time`/next-alarm computation).
14. **Don't commit** unless explicitly asked.

## Security Auditing

- `.github/workflows/dependency-review.yml` runs `actions/dependency-review-action` on every PR (`pull_request_target`; checks out only the base SHA, `persist-credentials: false`). It fails on new **critical** vulnerabilities in `development`/`runtime`/`unknown` scopes and always comments a summary on the PR. Never add steps that install or execute PR code to this workflow.
- Before adding or upgrading dependencies, run `npm audit` and keep `package-lock.json` in sync.
- Fix vulnerable transitive dependencies via `package.json` `overrides` (currently `decode-uri-component`, `image-size`, `query-string`, `shell-quote`), or remove the dependency. The `decode-uri-component` override is ESM-only, so `metro.config.js` serves the CJS bridge in `shims/decode-uri-component-interop.js`; keep both in place.
- Math evaluation uses the built-in tokenizer in `src/tasks/mathEquation.ts` (`expr-eval` was removed for security); do not reintroduce a dynamic evaluator.

## Out of Scope

`WRITE_EXTERNAL_STORAGE`, `Datasource.alarmData` sample seed, Compose `@Preview` scaffolding, and the `ExampleUnitTest`/`ExampleInstrumentedTest` placeholders — all scaffolding artifacts with no product behavior (`docs/07` §8).
