# MeghDrive Website

Download website for **MeghDrive**, a free Android app that turns your own
Telegram account into a private cloud drive. Built with **Next.js (App Router)
+ TypeScript** and plain CSS. Static export, so hosting is free.

Design: solid colors only, no gradients. Deep Teal `#0F766E`, Deep Navy
`#0B1220`, light background `#F4F7F7`, Plus Jakarta Sans headings + Inter body,
28px rounded cards. Animations are original: scroll-reveal, mouse-parallax CSS
phone mockup, floating chips, animated counters, marquee, accordion FAQ.
`prefers-reduced-motion` is respected.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Build (static export)

```bash
npm run build
```

Output goes to `out/` — plain HTML/CSS/JS, no server needed.

## Deploy free

**Cloudflare Pages (recommended)**
1. Push this folder to a GitHub repo.
2. Cloudflare dashboard → Workers & Pages → Create → Pages → connect the repo.
3. Build command: `npm run build` · Output directory: `out`
4. Deploy. You get a free `*.pages.dev` URL.

**GitHub Pages**
1. Push to GitHub, run `npm run build`, publish the `out/` folder
   (e.g. with the `gh-pages` branch or a GitHub Action).
2. If the site lives under `username.github.io/repo-name/`, set
   `basePath: "/repo-name"` in `next.config.ts` before building.

**Vercel**
1. Import the repo at vercel.com. Framework preset: Next.js.
2. Deploy — the static export is served automatically.

## Publishing a new app version (important)

Two places must stay in sync, otherwise in-app update checks break:

1. **`lib/site.ts`** — update `apkUrl`, `versionName`, `versionCode`,
   `apkSize`, `changelog`. Every Download button on the site reads from here.
2. **`public/version.json`** — the app fetches this file to check for updates:

```json
{
  "latestVersionCode": 2,
  "latestVersionName": "1.0.1",
  "apkUrl": "https://github.com/asaduzzaman8316/MeghDrive/releases/download/v1.0.1/MeghDrive-v1.0.1.apk",
  "changelog": "What changed in this version",
  "forceUpdate": false
}
```

Release checklist:
1. Bump `versionCode` (+1) and `versionName` in the Android app.
2. Build the signed release APK (always the same keystore).
3. GitHub → Releases → new tag (e.g. `v1.0.1`) → upload the APK.
4. Update `lib/site.ts` and `public/version.json` with the new values.
5. Rebuild/redeploy the website. Users get the update notification
   next time they open the app.

## Placeholders to replace (TODO)

- `lib/site.ts` → `apkUrl` (placeholder GitHub Releases URL),
  `githubUrl`, `apkSize` ("TODO MB"), version fields.
- `public/version.json` → same APK URL and version values.
- Version shown on the site is placeholder **v1.0.0**.

## Project structure

```
app/
  layout.tsx      fonts + metadata
  page.tsx        all sections (hero, stats, features, how, share,
                  download, honest limits, FAQ, changelog, CTA, footer)
  globals.css     full design system + animations
  icon.svg        favicon (original cloud + M mark)
components/
  Navbar.tsx      sticky glass navbar
  PhoneMockup.tsx pure-CSS MeghDrive phone with mouse parallax
  Reveal.tsx      scroll-reveal wrapper (IntersectionObserver)
  Counter.tsx     animated stat counters
  Faq.tsx         smooth accordion
  Logo.tsx        original logo component
lib/
  site.ts         single config: APK URL, version, GitHub URL
public/
  version.json    in-app update check file
```

MeghDrive is an independent app. Not made by or affiliated with Telegram.
