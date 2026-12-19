# MeghDrive Website and Telegram Broker

Static download website and read-only Telegram Cloud browser for **MeghDrive**,
a free Android app that turns a Telegram account into a private cloud drive.
The website is a Next.js static export; Telegram access runs in a separate
Node.js service that can be deployed on Railway.

The design uses solid colors, original page animations, Three.js for the cloud
illustration, and self-hosted Flaticon UIcons. Reduced-motion preferences are
respected. No third-party scripts, remote fonts, or analytics are loaded.

## Run locally

Copy the website environment template and set the local broker URL:

```powershell
Copy-Item .env.example .env.local
```

`.env.local` should contain:

```dotenv
NEXT_PUBLIC_TELEGRAM_BROKER_URL=http://localhost:8787
```

Set up the broker in another terminal:

```powershell
Copy-Item telegram-broker\.env.example telegram-broker\.env
```

Generate a session encryption key:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Replace the placeholders in `telegram-broker\.env` with your own Telegram API
credentials and generated key, and set:

```dotenv
WEB_ORIGIN=http://localhost:3000
SESSION_DB_PATH=./data/meghdrive-sessions.sqlite
PORT=8787
```

Then start both services:

```powershell
npm --prefix telegram-broker install
npm --prefix telegram-broker run dev
```

```powershell
npm install
npm run dev
```

Open http://localhost:3000/cloud. It contains no sample files; sign-in needs
valid Telegram API credentials and a reachable broker. Telegram API credentials
belong only in the broker's environment, never in the website or a
`NEXT_PUBLIC_*` variable.

## Cloud browser scope

The browser discovers the signed-in account's accessible Telegram channels and
groups. It does not guess which conversation is MeghDrive's storage channel or
invent folder semantics; choose the appropriate discovered conversation.
Files are Telegram messages with media, identified by their conversation and
message ID. Search, sorting, pagination, authenticated downloads, and safe
image/video/audio/PDF previews are read-only.

Upload, delete, rename, move, favorites, virtual folders, recycle bin, and other
mutations are disabled until the Android channel/message schema and a shared
metadata design are supplied. The broker streams Telegram file content without
writing file bytes to its disk. Browser previews/downloads are held in browser
memory only. This does not yet provide app/web metadata synchronization.

The broker encrypts Telegram StringSessions with AES-256-GCM in a SQLite
database on a Railway volume, using Node.js's built-in SQLite driver (no native
addon or Python build dependency). Use Node.js 22.13 or later. Browser access
tokens are short-lived and held in tab session storage; signing out deletes the
broker session. The `telegram` npm package (GramJS) is archived upstream; it is
used because this integration specifically requests GramJS. Review its
maintenance status and Telegram's API terms before production use.

## Deploy the broker on Railway

1. Deploy the static website once and note its exact HTTPS origin (for example
   `https://meghdrive.example.com`).
2. In your existing Railway project, add a new service from this GitHub
   repository. Set its **Root Directory** to `/telegram-broker`; keep it
   separate from your existing share-service.
3. Add a Railway **Volume** mounted at `/data`. The SQLite database must be on
   the volume to survive restarts.
4. Configure **one replica**. The SQLite database and in-memory login throttles
   are designed for one Railway instance.
5. Add the following variables to the Railway service:

   | Variable | Value |
   |---|---|
   | `TELEGRAM_API_ID` | Numeric Telegram application ID from `my.telegram.org`; server only |
   | `TELEGRAM_API_HASH` | Telegram application hash; server-only secret |
   | `SESSION_ENCRYPTION_KEY` | Base64 for exactly 32 random bytes; generate with the command above |
   | `SESSION_DB_PATH` | `/data/meghdrive-sessions.sqlite` |
   | `WEB_ORIGIN` | Exact website origin, e.g. `https://meghdrive.example.com`, without a trailing slash |
   | `AUTH_TOKEN_TTL_MINUTES` | `60` (optional; allowed range 5–1440) |
   | `PORT` | Leave unset; Railway injects it. The local value is `8787`. |

   Keep the encryption key backed up securely. Use a separate Telegram API app
   for this broker; do not reuse the Android client's credentials. Never commit
   real environment values.
6. Deploy the service. `nixpacks.toml` installs dependencies with
   `npm ci --include=dev` (including TypeScript build tools even when
   `NPM_CONFIG_PRODUCTION` is set); `railway.toml` runs `npm run build`.
   The service starts with `npm start` and uses `/health` for its health check.
   Generate a Railway HTTPS domain, for example
   `https://meghdrive-broker.up.railway.app`.
7. Set the website build variable
   `NEXT_PUBLIC_TELEGRAM_BROKER_URL=https://meghdrive-broker.up.railway.app`.
   If Railway gave your broker a different hostname, update that exact origin
   in `public/_headers` and `vercel.json` (`connect-src`, `img-src`,
   `media-src`, and `frame-src`). Rebuild and redeploy the static website.
8. Confirm `https://<broker-domain>/health` returns `{"ok":true}`, then connect
   from the deployed website.

The complete broker template is
[`telegram-broker/.env.example`](./telegram-broker/.env.example); it contains
placeholders only. Railway injects `PORT`. Locally, use
`SESSION_DB_PATH=./data/meghdrive-sessions.sqlite`; generated databases are
ignored by Git. Losing or rotating `SESSION_ENCRYPTION_KEY` makes existing
encrypted sessions unreadable and users must sign in again.

### Broker endpoints

- `POST /api/auth/start` — send a Telegram code for an E.164 phone number.
- `POST /api/auth/code` — verify the code and determine whether 2FA is needed.
- `POST /api/auth/password` — finish sign-in when Telegram requires 2FA.
- `POST /api/auth/refresh` — rotate a still-valid bearer token.
- `GET /api/me`, `GET /api/dialogs`, `GET /api/files` — require a bearer token.
- `GET /api/files/:messageId/content` — authenticated stream with Range
  support; `?thumb=1` returns an available Telegram thumbnail.
- `POST /api/auth/logout` — revoke tokens and delete the encrypted session.

Health and pre-authentication login endpoints are the only bearer-token
exceptions. Login start is limited to 5 requests per phone and 20 per IP per
15 minutes. Code/password verification is limited to 10 per phone and 30 per IP
per 15 minutes. The throttles are in-memory and reset on service restart.

## Build and static deployment

```bash
npm install
npm run build
```

The static website is emitted to `out/`; the Railway broker remains a separate
runtime service.

**Cloudflare Pages:** Build command `npm run build`, output directory `out`.
`public/_headers` configures the security response headers.

**Vercel:** Deploy the Next.js project with
`NEXT_PUBLIC_TELEGRAM_BROKER_URL` set in the build environment. `vercel.json`
configures response headers.

**GitHub Pages:** Publish `out/`. GitHub Pages does not apply `_headers`; use a
CDN or reverse proxy that sets the security headers before enabling Telegram
access.

The static CSP permits the example Railway hostname only. Change the CSP for a
custom/different broker domain. The policy excludes third-party scripts and
`unsafe-eval`; `'unsafe-inline'` is needed for Next.js static hydration and
inline layout styles. A nonce-only CSP requires a dynamic edge/server layer,
not a plain static export.

## Publishing a new app version

Keep these two values in sync with the Android app:

1. **`lib/site.ts`** — update `apkUrl`, `versionName`, `versionCode`, `apkSize`,
   and `changelog`.
2. **`public/version.json`** — update the in-app version check data.

Build and upload the signed APK to a GitHub Release, update both website
version sources, then rebuild/redeploy the site.

## Project structure

```text
app/
  cloud/page.tsx       live, read-only Telegram browser
  globals.css          design system and cloud dashboard styles
  layout.tsx           metadata and local icon stylesheet
  page.tsx             download website
components/
  CloudScene.tsx       Three.js cloud illustration
  FlaticonIcon.tsx     self-hosted Flaticon UIcons
telegram-broker/
  src/server.ts        Railway Express/GramJS broker
  src/session-store.ts AES-256-GCM SQLite session and token store
  .env.example         server-only environment placeholders
public/
  _headers             Cloudflare Pages security headers
  icons/               self-hosted Flaticon UIcons subset
  fonts/               self-hosted Flaticon UIcons font
  version.json         in-app update check file
```

MeghDrive is independent and is not made by or affiliated with Telegram.
