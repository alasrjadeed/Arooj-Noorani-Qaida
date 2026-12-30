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
if [ ! -d "$DIST_DIR" ] || [ ! -f "$DIST_DIR/index.html" ]; then
  echo "Web build not found in $DIST_DIR. Run 'bun run build' first." >&2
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

build_variant() {
  local EDITION="$1"        # phone | tablet | tv
  local PKG="$2"            # com.arooj.nooraniqaida.phone
  local APP_NAME="$3"       # Arooj Qaida Phone
  local ORIENTATION="$4"    # portrait | sensor | landscape
  local IS_TV="$5"          # true | false
  local ICON_SRC="$6"       # path to 512x512 png
  local OUT_APK="$OUT_DIR/arooj-qaida-${EDITION}.apk"
  local OUT_AAB="$OUT_DIR/arooj-qaida-${EDITION}.aab"

  echo "=== Building $EDITION APK ($PKG) ==="
  local W="$WORK_BASE/$EDITION"
  rm -rf "$W"
  mkdir -p "$W/res/values" "$W/res/mipmap-xxxhdpi" "$W/assets/www" "$W/gen" "$W/classes" "$W/dex" "$W/src/com/arooj/nooraniqaida"

  # Copy exact web production dist (zero changes to web app)
  cp -r "$DIST_DIR/"* "$W/assets/www/"

  # Copy icon
  cp "$ICON_SRC" "$W/res/mipmap-xxxhdpi/ic_launcher.png"

  # strings.xml
  cat > "$W/res/values/strings.xml" <<EOF
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">$APP_NAME</string>
    <string name="app_edition">$EDITION</string>
</resources>
EOF

  # AndroidManifest.xml
  local TV_FEATURES=""
  local TV_BANNER_ATTR=""
  local TV_INTENT=""
  if [ "$IS_TV" = "true" ]; then
    TV_FEATURES='    <uses-feature android:name="android.software.leanback" android:required="true" />
    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />'
    TV_BANNER_ATTR='android:banner="@mipmap/ic_launcher"'
    TV_INTENT='                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />'
  else
    TV_FEATURES='    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />'
  fi

  cat > "$W/AndroidManifest.xml" <<EOF
<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="$PKG"
    android:versionCode="1"
    android:versionName="1.0.0">

    <uses-sdk android:minSdkVersion="24" android:targetSdkVersion="34" />
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
$TV_FEATURES

    <application
        android:label="@string/app_name"
        android:icon="@mipmap/ic_launcher"
        $TV_BANNER_ATTR
        android:usesCleartextTraffic="true"
        android:hardwareAccelerated="true"
        android:allowBackup="true"
        android:theme="@android:style/Theme.DeviceDefault.NoActionBar">

        <activity
            android:name="com.arooj.nooraniqaida.MainActivity"
            android:exported="true"
            android:screenOrientation="$ORIENTATION"
            android:configChanges="orientation|screenSize|keyboardHidden|keyboard|navigation|screenLayout|smallestScreenSize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
$TV_INTENT
            </intent-filter>
        </activity>
    </application>
</manifest>
EOF

  # Copy MainActivity.java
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
  local AAB_BASE="$W/aab/base"
  rm -rf "$W/aab" "$W/base-proto.apk" "$W/base.zip"
  mkdir -p "$AAB_BASE/manifest" "$AAB_BASE/dex"
  "$AAPT2" link --proto-format \
    -o "$W/base-proto.apk" \
    -I "$PLATFORM_JAR" \
    --manifest "$W/AndroidManifest.xml" \
    --java "$W/gen" \
    --custom-package com.arooj.nooraniqaida \
    --auto-add-overlay \
    -A "$W/assets" \
    "$W/res.zip"
  unzip -q -o "$W/base-proto.apk" 'AndroidManifest.xml' 'resources.pb' 'res/*' 'assets/*' -d "$AAB_BASE"
  mv "$AAB_BASE/AndroidManifest.xml" "$AAB_BASE/manifest/AndroidManifest.xml"
  cp "$W/dex/classes.dex" "$AAB_BASE/dex/classes.dex"
  (cd "$AAB_BASE" && zip -q -r "$W/base.zip" manifest dex res assets resources.pb)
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

  ls -lh "$OUT_APK" "$OUT_AAB"
}

build_variant "phone"  "com.arooj.nooraniqaida.phone"  "Arooj Qaida Phone"  "portrait"  "false" "$ROOT_DIR/public/pwa-512x512.png"
build_variant "tablet" "com.arooj.nooraniqaida.tablet" "Arooj Qaida Tablet" "sensor"    "false" "$ROOT_DIR/public/pwa-512x512.png"
build_variant "tv"     "com.arooj.nooraniqaida.tv"     "Arooj Qaida TV"     "landscape" "true"  "$ROOT_DIR/public/tv-icon-512x512.png"

echo ""
echo "All 3 Android APKs and AABs built successfully in: $OUT_DIR"
