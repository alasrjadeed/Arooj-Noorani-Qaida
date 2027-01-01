#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
SDK_DIR="${ANDROID_HOME:-$HOME/Android/Sdk}"
PLATFORM_JAR="$SDK_DIR/platforms/android-34/android.jar"
BUILD_TOOLS="$SDK_DIR/build-tools/34.0.0"

AAPT2="$BUILD_TOOLS/aapt2"
D8="$BUILD_TOOLS/d8"
ZIPALIGN="$BUILD_TOOLS/zipalign"
APKSIGNER="$BUILD_TOOLS/apksigner"

DIST_DIR="$ROOT_DIR/dist"
OUT_DIR="$ROOT_DIR/android-apks"
WORK_BASE="$ROOT_DIR/android-apps/.build"
W="$WORK_BASE/universal"

PACKAGE="${PACKAGE:-com.arooj.nooraniqaida.phone}"
APP_NAME="Arooj Noorani Qaida"
VERSION_CODE="${VERSION_CODE:-2}"
VERSION_NAME="${VERSION_NAME:-1.0.0}"
OUT_APK="$OUT_DIR/arooj-qaida.apk"
OUT_AAB="$OUT_DIR/arooj-qaida.aab"

KEYSTORE="${KEYSTORE:-$ROOT_DIR/android-apps/debug.keystore}"
KEYSTORE_PASS="${KEYSTORE_PASS:-android}"
KEY_PASS="${KEY_PASS:-android}"
KEY_ALIAS="${KEY_ALIAS:-androiddebugkey}"
BUNDLETOOL="${BUNDLETOOL:-$WORK_BASE/bundletool-all-1.17.0.jar}"
BUNDLETOOL_URL="https://github.com/google/bundletool/releases/download/1.17.0/bundletool-all-1.17.0.jar"

if [ ! -f "$PLATFORM_JAR" ]; then
  echo "Missing Android platform jar: $PLATFORM_JAR" >&2
  exit 1
fi
if [ ! -x "$AAPT2" ] || [ ! -x "$D8" ] || [ ! -x "$ZIPALIGN" ] || [ ! -x "$APKSIGNER" ]; then
  echo "Missing Android build-tools in $BUILD_TOOLS" >&2
  exit 1
fi
if [ ! -d "$ROOT_DIR/node_modules" ]; then
  echo "node_modules not found in $ROOT_DIR. Run 'npm install --legacy-peer-deps' first." >&2
  exit 1
fi

# The APK serves its bundled web app from https://appassets.androidplatform.net/
# (root of assets/www). Always build with base '/' so index.html, CSS, JS,
# manifest and service worker all use root-relative URLs. A Pages build with
# VITE_BASE_PATH=/Arooj-Noorani-Qaida/ would 404 every asset and show a blank screen.
echo "=== Building root-based web bundle for APK/AAB ==="
(cd "$ROOT_DIR" && VITE_BASE_PATH=/ npm run build)

if [ ! -f "$DIST_DIR/index.html" ]; then
  echo "Web build failed: $DIST_DIR/index.html missing." >&2
  exit 1
fi
if grep -q '/Arooj-Noorani-Qaida/assets/' "$DIST_DIR/index.html"; then
  echo "Refusing to package a GitHub Pages base-path build into the APK." >&2
  exit 1
fi

mkdir -p "$OUT_DIR" "$WORK_BASE"

if [ ! -f "$BUNDLETOOL" ]; then
  echo "Downloading bundletool to $BUNDLETOOL"
  curl -fSL --retry 2 -o "$BUNDLETOOL" "$BUNDLETOOL_URL"
fi

if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -storepass android \
    -alias androiddebugkey \
    -keypass android \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=Arooj Noorani Qaida,O=Arooj,C=BH" >/dev/null 2>&1
fi

echo "=== Building universal APK + AAB ($PACKAGE) ==="
rm -rf "$W"
mkdir -p "$W/res/values" "$W/res/mipmap-xxxhdpi" "$W/res/drawable-xhdpi" \
  "$W/assets/www" "$W/gen" "$W/classes" "$W/dex" "$W/src/com/arooj/nooraniqaida"

# Exact web production build (zero changes to the web app)
cp -r "$DIST_DIR/"* "$W/assets/www/"

# Phone/tablet launcher icon + Android TV banner
cp "$ROOT_DIR/public/pwa-512x512.png" "$W/res/mipmap-xxxhdpi/ic_launcher.png"
cp "$ROOT_DIR/android-apps/assets/tv-banner.png" "$W/res/drawable-xhdpi/tv_banner.png"

cat > "$W/res/values/strings.xml" <<EOF
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">$APP_NAME</string>
    <string name="app_edition">universal</string>
</resources>
EOF

# One manifest for phone, tablet and Android TV.
# MainActivity resolves ?edition=phone|tablet|tv at runtime from device features.
cat > "$W/AndroidManifest.xml" <<EOF
<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="$PACKAGE"
    android:versionCode="$VERSION_CODE"
    android:versionName="$VERSION_NAME">

    <uses-sdk android:minSdkVersion="24" android:targetSdkVersion="34" />
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />

    <!-- Optional features so one package works on phones, tablets and Android TV -->
    <uses-feature android:name="android.software.leanback" android:required="false" />
    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />

    <application
        android:label="@string/app_name"
        android:icon="@mipmap/ic_launcher"
        android:banner="@drawable/tv_banner"
        android:usesCleartextTraffic="true"
        android:hardwareAccelerated="true"
        android:allowBackup="true"
        android:theme="@android:style/Theme.DeviceDefault.NoActionBar">

        <activity
            android:name="com.arooj.nooraniqaida.MainActivity"
            android:exported="true"
            android:screenOrientation="sensor"
            android:configChanges="orientation|screenSize|keyboardHidden|keyboard|navigation|screenLayout|smallestScreenSize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
EOF

cp "$ROOT_DIR/android-apps/src/MainActivity.java" "$W/src/com/arooj/nooraniqaida/MainActivity.java"

# 1. Compile resources
"$AAPT2" compile --dir "$W/res" -o "$W/res.zip"

# 2. Link resources + manifest + assets -> unsigned apk + R.java
"$AAPT2" link \
  -o "$W/unsigned.apk" \
  -I "$PLATFORM_JAR" \
  --manifest "$W/AndroidManifest.xml" \
  --java "$W/gen" \
  --custom-package com.arooj.nooraniqaida \
  --auto-add-overlay \
  -A "$W/assets" \
  "$W/res.zip"

# 3. Compile Java sources (javac targeting Java 8 bytecode for d8)
javac -source 8 -target 8 \
  -bootclasspath "$PLATFORM_JAR" \
  -classpath "$PLATFORM_JAR" \
  -d "$W/classes" \
  "$W/gen/com/arooj/nooraniqaida/R.java" \
  "$W/src/com/arooj/nooraniqaida/MainActivity.java"

# 4. Dex bytecode
find "$W/classes" -name '*.class' > "$W/classes.list"
"$D8" --release --lib "$PLATFORM_JAR" --output "$W/dex" @"$W/classes.list"

# 5. Add classes.dex to APK
(cd "$W/dex" && zip -q "$W/unsigned.apk" classes.dex)

# 6. Zipalign
"$ZIPALIGN" -f 4 "$W/unsigned.apk" "$W/aligned.apk"

# 7. Sign APK
"$APKSIGNER" sign \
  --ks "$KEYSTORE" \
  --ks-pass "pass:$KEYSTORE_PASS" \
  --key-pass "pass:$KEY_PASS" \
  --ks-key-alias "$KEY_ALIAS" \
  --out "$OUT_APK" \
  "$W/aligned.apk"

# 8. Build signed Android App Bundle (AAB) with proto-format resources
local_aab_base="$W/aab/base"
rm -rf "$W/aab" "$W/base-proto.apk" "$W/base.zip"
mkdir -p "$local_aab_base/manifest" "$local_aab_base/dex"
"$AAPT2" link --proto-format \
  -o "$W/base-proto.apk" \
  -I "$PLATFORM_JAR" \
  --manifest "$W/AndroidManifest.xml" \
  --java "$W/gen" \
  --custom-package com.arooj.nooraniqaida \
  --auto-add-overlay \
  -A "$W/assets" \
  "$W/res.zip"
unzip -q -o "$W/base-proto.apk" 'AndroidManifest.xml' 'resources.pb' 'res/*' 'assets/*' -d "$local_aab_base"
mv "$local_aab_base/AndroidManifest.xml" "$local_aab_base/manifest/AndroidManifest.xml"
cp "$W/dex/classes.dex" "$local_aab_base/dex/classes.dex"
(cd "$local_aab_base" && zip -q -r "$W/base.zip" manifest dex res assets resources.pb)
java -jar "$BUNDLETOOL" build-bundle \
  --modules="$W/base.zip" \
  --output="$OUT_AAB" \
  --overwrite
jarsigner -keystore "$KEYSTORE" \
  -storepass "$KEYSTORE_PASS" \
  -keypass "$KEY_PASS" \
  -sigalg SHA256withRSA \
  -digestalg SHA-256 \
  "$OUT_AAB" "$KEY_ALIAS"
java -jar "$BUNDLETOOL" validate --bundle="$OUT_AAB"

echo ""
ls -lh "$OUT_APK" "$OUT_AAB"
