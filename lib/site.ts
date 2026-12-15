/**
 * MeghDrive website — single place to change release details.
 *
 * TODO (Asad): when you publish a new APK on GitHub Releases,
 * update `apkUrl`, `versionName`, `versionCode` and `apkSize` here,
 * and mirror the same values in `public/version.json`
 * (the app reads version.json to check for updates).
 */
export const site = {
  name: "MeghDrive",
  tagline: "Your files, in your own cloud.",
  description:
    "MeghDrive turns your own Telegram account into a private cloud drive. " +
    "Organize files in cloud folders, back up your camera automatically, " +
    "and share links with expiry and password — no new storage bill.",

  // TODO: replace with the real GitHub Releases APK link for each release.
  apkUrl:
    "https://github.com/asaduzzaman8316/MeghDrive/releases/download/v1.0.0/MeghDrive-v1.0.0.apk",
  // TODO: replace with your real GitHub repo URL.
  githubUrl: "https://github.com/asaduzzaman8316/MeghDrive",

  versionName: "1.0.0", // TODO: keep in sync with the APK you upload
  versionCode: 1, // TODO: must increase by 1 on every release
  apkSize: "TODO MB", // TODO: real APK size, e.g. "24 MB"
  minAndroid: "Android 8.0 (API 26) or newer",
  changelog: "First public release of MeghDrive.",
} as const;
