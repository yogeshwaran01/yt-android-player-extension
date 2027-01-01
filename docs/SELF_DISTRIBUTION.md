# Personal Self-Distributed Signed `.xpi` & GitHub Actions Guide

This workflow builds a Mozilla-signed `.xpi` for **private/personal use** (`--channel unlisted`) so you can install **Yogesh YT** permanently on Release **Firefox for Android** without publishing it publicly on AMO.

## Option 1: Automated CI/CD via GitHub Actions (Recommended)

Two workflows are configured in `.github/workflows/`:
- **`CI`** ([ci.yml](../.github/workflows/ci.yml)): runs on every push to `main` and pull request — runs `npm run check`, `npm run lint:ext`, and uploads unsigned build + source verification artifacts.
- **`Release Signed XPI`** ([release.yml](../.github/workflows/release.yml)): runs on `v*` tag pushes or manual **Run workflow** — signs the extension via Mozilla AMO (`--channel unlisted`), uploads `yogesh-yt-signed-xpi` as a **Workflow Artifact**, and attaches the signed `.xpi` + `yogesh_yt-source.zip` to a **GitHub Release**.

### What You Need to Set Up on GitHub (One-Time)
1. Generate AMO API credentials at <https://addons.mozilla.org/developers/addon/api/key/> (**JWT issuer** and **JWT secret**).
2. In your GitHub repo (`yogeshwaran01/yt-android-player-extension`), go to **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `AMO_JWT_ISSUER`: your JWT issuer (`user:...`)
   - `AMO_JWT_SECRET`: your JWT secret
3. Push `main` and push a version tag matching `package.json` / `public/manifest.json` (remember to bump the version before each new signed release since AMO rejects duplicate versions):
   ```bash
   git push -u origin main
   git tag v0.1.1
   git push origin v0.1.1
   ```
   Or trigger **Actions → Release Signed XPI → Run workflow** directly in GitHub.
4. Download the signed `.xpi` from **Releases** (or the **Artifacts** section of the workflow run) directly on your Android phone and install it in Firefox via **Settings → About Firefox** (tap logo ×5) → **Install extension from file**.

---

## Option 2: Sign Locally from Your Mac
1. Export your credentials in your shell (never commit `pub.env` or `.env`):
   ```bash
   export WEB_EXT_API_KEY="user:xxxxxxxx:xxx"
   export WEB_EXT_API_SECRET="your_jwt_secret"
   ```
2. Run:
   ```bash
   npm run check
   npm run sign:unlisted
   ```
3. Push the signed `.xpi` to your connected Android phone:
   ```bash
   adb -s <serial> push web-ext-artifacts/*.xpi /sdcard/Download/yogesh-yt.xpi
   ```
