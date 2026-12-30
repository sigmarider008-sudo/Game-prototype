# Building the Cinderbell Android APK

This project is pre-configured with **Capacitor** and includes a ready-to-open `android/` Gradle project locked to landscape orientation.

## Easiest Option: Download APK Built Automatically on GitHub

A GitHub Actions workflow is included at `.github/workflows/build-android-apk.yml`.

1. Push/sync this project to your GitHub repository.
2. Open your repository on GitHub and click the **Actions** tab.
3. Wait for **Build Android APK** to finish (green checkmark) — or trigger it manually with **Run workflow**.
4. Click the completed run and download **Cinderbell-debug-apk** under **Artifacts**, then unzip it to get `app-debug.apk`.

## Local Build Option: Android Studio

## Prerequisites

- **Node.js** (18+ recommended)
- **Android Studio** (latest stable, which includes the Android SDK, Gradle, and emulator tools)

## Step-by-Step APK Build

1. **Export to GitHub & clone locally**
   - Use the **GitHub** button in AI Studio chat to push/export this project to a repository, then clone it to your computer.

2. **Install dependencies & sync web assets**
   ```bash
   npm install
   npm run build:android
   ```
   This builds the production web bundle into `dist/` and copies it into the `android/` project.

3. **Open in Android Studio**
   ```bash
   npm run open:android
   ```
   Or open the `android/` folder directly inside Android Studio and wait for Gradle sync to finish.

4. **Build the APK**
   - **Debug / test APK:** `Build → Build Bundle(s) / APK(s) → Build APK(s)`
     The APK is created at `android/app/build/outputs/apk/debug/app-debug.apk`.
   - **Signed release APK or Play Store bundle:** `Build → Generate Signed Bundle / APK...`
     Choose **APK** (for direct sideloading) or **Android App Bundle (AAB)** (for Google Play), then create/select a keystore.

## Adding Ads Later

- **HTML/JavaScript banner tags:** Paste your ad snippet into the `htmlCode` fields in `src/game/adConfig.ts`, then run `npm run build:android`.
- **Native Google AdMob:** Install `@capacitor-community/admob` and initialize it in the app alongside your AdMob App ID inside `android/app/src/main/AndroidManifest.xml`.

## Updating the Android App After Code Changes

Any time you change game code or assets, run:

```bash
npm run build:android
```

Then rebuild the APK in Android Studio.
