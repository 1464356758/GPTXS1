#!/usr/bin/env bash
# Builds from the checked-in assets without Gradle. Uses official SDK build-tools.
set -eu
cd "$(dirname "$0")"
: "$BT" "$ANDROID_JAR" "$ECJ" "$KEYSTORE"
OUT="$(pwd)/build/manual"
mkdir -p "$OUT"
TMP=$(mktemp -d "$OUT/pack.XXXXXX")
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/classes" "$TMP/dex"
M=app/src/main
if [ -f ../app/stories.js ]; then python3 assemble_ui.py; fi
node --check "$M/assets/room.js"
sed -e 's/<manifest /<manifest package="cn.weiwan.reel" android:versionCode="320" android:versionName="3.2.0" /' -e '/<application /i\    <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="35"/>' "$M/AndroidManifest.xml" > "$TMP/AndroidManifest.xml"
"$BT/aapt2" compile --dir "$M/res" -o "$TMP/resources.zip"
"$BT/aapt2" link --manifest "$TMP/AndroidManifest.xml" -I "$ANDROID_JAR" -A "$M/assets" -o "$TMP/app.apk" "$TMP/resources.zip"
java -jar "$ECJ" -1.8 -nowarn -proc:none -encoding UTF-8 -bootclasspath "$ANDROID_JAR:$BT/core-lambda-stubs.jar" -d "$TMP/classes" "$M"/java/cn/weiwan/reel/*.java
(cd "$TMP/classes" && zip -qr "$TMP/classes.jar" .)
"$BT/d8" --min-api 26 --lib "$ANDROID_JAR" --release --output "$TMP/dex" "$TMP/classes.jar"
(cd "$TMP/dex" && zip -q "$TMP/app.apk" classes*.dex)
"$BT/zipalign" -f -p 4 "$TMP/app.apk" "$TMP/aligned.apk"
APK="$OUT/reel-3.apk"
if ! test -f "$KEYSTORE"; then
 keytool -genkeypair -keystore "$KEYSTORE" -storetype PKCS12 -alias androiddebugkey -storepass android -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Android Debug,O=Android,C=US'
fi
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass pass:android --ks-key-alias androiddebugkey --out "$APK" "$TMP/aligned.apk"
"$BT/apksigner" verify --verbose "$APK"
"$BT/zipalign" -c -p 4 "$APK"
"$BT/aapt" dump badging "$APK" | head -16
unzip -tq "$APK"
sha256sum "$APK"
