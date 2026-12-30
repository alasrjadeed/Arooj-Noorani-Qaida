# Huawei AppGallery submission pack — Arooj Noorani Qaida

Package name: `com.arooj.nooraniqaida.phone` · versionCode `1` · versionName `1.0.0` · minSdk `24` / targetSdk `34`
- **Single App Bundle for all devices:** `../android-apks/arooj-qaida.aab` (5.1 MB, signed) — supports Android phone, tablet, and Android TV in one package.
- Universal APK (backup / direct install): `../android-apks/arooj-qaida.apk` (5.2 MB, v2 + v3 signed).

The manifest declares `android.software.leanback` and `android.hardware.touchscreen` as `required="false"`, includes `LAUNCHER` + `LEANBACK_LAUNCHER` activities and a 320×180 TV banner, and `MainActivity` picks the right UI at runtime (`phone` / `tablet` / `tv`) from device features.

## App Signing (required for AAB; Method 2 — own upload key)

- Upload certificate: `upload_certificate.pem` (safe to upload to HarmonyOS Developer Center).
- Upload key keystore: `../android-apps/upload-keystore.jks` (alias `upload`, RSA 2048, valid to 2054) — **keep secret, never upload or commit**.
- Passwords: `../android-apps/.release-signing.env` (chmod 600, gitignored) — needed only to rebuild/sign future updates.
- Certificate SHA-256: `78D616F0220685B875089CB6947023A5F6030E1DED7F94680E0ED06E844B04E2` (matches the AAB and APK).
- To rebuild later: `set -a; . android-apps/.release-signing.env; set +a; export KEYSTORE="$PWD/$KEYSTORE"; bash android-apps/build-apks.sh` (downloads bundletool automatically if missing).
- If this is the app's first AppGallery release and you prefer not to manage a key, choose Method 1 instead: let HarmonyOS Developer Center create and manage the signing key, then upload the AAB (you cannot export that key later).

## Visual assets

These assets are captured from the real phone edition (`?edition=phone`) included in the universal app.

| Asset | File | Huawei spec | Status |
| --- | --- | --- | --- |
| App icon | `icon-512x512.png` | 512×512 PNG, square, ≤ 2 MB, identical to APK icon | 512×512, 23 KB |
| Screenshots (3–8) | `01-book-cover.png` … `08-dark-mode.png` | 450×800 PNG/JPG, ≤ 2 MB each, sides 320–3840 px | 8 files, 450×800, 68–157 KB each |

Upload order (best first):
1. `01-book-cover.png` — book-cover home / trilingual branding
2. `02-lessons-home.png` — 17-lesson Noorani Qaida curriculum
3. `03-lesson-practice.png` — color-coded Tajweedi letter practice
4. `04-surah-reader.png` — Surahs & word-by-word offline recitation
5. `05-progress.png` — learner profiles, stars & progress
6. `06-parental-controls.png` — parental controls dashboard
7. `07-settings.png` — languages, theme & voice settings
8. `08-dark-mode.png` — dark theme preview

## Optional upload (boosts listing display)

- `intro-portrait-720x1280.mp4` — 20 s portrait app introduction video, 720×1280 H.264 MP4, 900 KB.
  Huawei spec: 9:16 portrait 720×1280 (same orientation as screenshots), MOV/MP4, 15 s–2 min, ≤ 500 MB.

## Notes

- Do not add phone/device frames, watermark, or other brands' hardware to the screenshots.
- Icon must match the launcher icon inside the AAB (`public/pwa-512x512.png`).
- Official specs: https://developer.huawei.com/consumer/en/doc/agc-release_app
