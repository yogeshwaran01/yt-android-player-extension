# Personal Self-Distributed Signed `.xpi` Guide

This workflow builds a Mozilla-signed `.xpi` for **private/personal use** (`--channel unlisted`) so you can install **Yogesh YT** permanently on Release **Firefox for Android** without publishing it publicly on AMO.

## 1. Create Free AMO API Keys (One-Time)
1. Sign in at <https://addons.mozilla.org/developers/addon/api/key/>.
2. Click **Generate new credentials** and copy your **JWT issuer** (`WEB_EXT_API_KEY`) and **JWT secret** (`WEB_EXT_API_SECRET`).
3. Save them in your shell or `.env` (already gitignored):
   ```bash
   export WEB_EXT_API_KEY="user:xxxxxxxx:xxx"
   export WEB_EXT_API_SECRET="your_jwt_secret"
   ```
   > Note: If another AMO developer already claimed `yogesh-yt@users.noreply.github.com`, change `browser_specific_settings.gecko.id` in `public/manifest.json` to any unique string you own (e.g., `yogesh-yt-<your-handle>@users.noreply.github.com`) before your first sign.

## 2. Build, Lint & Sign the Unlisted `.xpi`
```bash
npm run check
npm run sign:unlisted
```
`web-ext sign` uploads `dist/` to Mozilla's automated signer (`--channel unlisted`) and downloads the signed `.xpi` into `web-ext-artifacts/`.

## 3. Install Permanently on Your Android Phone
Push the signed `.xpi` to your phone's Downloads folder (pass `-s <device-serial>` if multiple ADB transports exist):
```bash
adb -s <serial> push web-ext-artifacts/*.xpi /sdcard/Download/yogesh-yt.xpi
```
Then on your phone in **Firefox for Android**:
1. Open **Settings → About Firefox** and tap the Firefox logo **5 times** to enable developer options.
2. Go back to **Settings → Install extension from file**.
3. Pick `Download/yogesh-yt.xpi` and confirm **Add**.

## Optional: Automated Signing via GitHub Releases
Add `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` as repository secrets in GitHub, then push a tag like `v0.1.0`. The workflow in `.github/workflows/release.yml` will build, lint, sign, and attach the `.xpi` to the GitHub Release automatically.
