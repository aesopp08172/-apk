#!/usr/bin/env bash
# Build using Android platform 35, Android Build Tools 35, and JDK 17+.
set -euo pipefail
cd "$(dirname "$0")"
sdk_root="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
android_jar="${ANDROID_JAR:-$sdk_root/platforms/android-35/android.jar}"
build_tools="${BUILD_TOOLS:-$sdk_root/build-tools/35.0.0}"
if [[ ! -f "$android_jar" || ! -x "$build_tools/d8" ]]; then
  echo "Set ANDROID_HOME to an SDK containing platform 35 and build-tools 35.0.0." >&2
  exit 1
fi
umask 077
mkdir -p build
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage/classes" "$stage/dex" "$stage/assets"
cp ../index.html ../combat.js ../audio.js ../models.js "$stage/assets/"
"$build_tools/aapt2" compile --dir res -o "$stage/res.zip"
"$build_tools/aapt2" link --manifest AndroidManifest.xml -I "$android_jar" -A "$stage/assets" -o "$stage/package.apk" "$stage/res.zip"
main_source=src/org/pocketduel/offline/GameActivity.java
if [[ -n "${ECJ_JAR:-}" ]]; then
  java -jar "$ECJ_JAR" -nowarn -source 8 -target 8 -bootclasspath "$android_jar:$build_tools/core-lambda-stubs.jar" -d "$stage/classes" "$main_source"
else
  javac -source 8 -target 8 -bootclasspath "$android_jar:$build_tools/core-lambda-stubs.jar" -d "$stage/classes" "$main_source"
fi
mapfile -t classes < <(find "$stage/classes" -name '*.class')
"$build_tools/d8" --min-api 26 --lib "$android_jar" --output "$stage/dex" "${classes[@]}"
(cd "$stage/dex" && zip -q "$stage/package.apk" classes.dex)
"$build_tools/zipalign" -p -f 4 "$stage/package.apk" "$stage/aligned.apk"
# Keep this local development key so subsequent prototype updates retain saves.
keystore="${POCKET_DUEL_KEYSTORE:-$HOME/.android/debug.keystore}"
if [[ ! -f "$keystore" ]]; then
  mkdir -p "$(dirname "$keystore")"
  keytool -genkeypair -keystore "$keystore" -storepass android -alias androiddebugkey -keypass android \
    -dname "CN=Android Debug,O=Android,C=US" -keyalg RSA -keysize 2048 -validity 10000
fi
"$build_tools/apksigner" sign --ks "$keystore" --ks-key-alias androiddebugkey --ks-pass pass:android \
  --key-pass pass:android --v4-signing-enabled false --out "$stage/signed.apk" "$stage/aligned.apk"
"$build_tools/apksigner" verify --verbose "$stage/signed.apk"
"$build_tools/zipalign" -c 4 "$stage/signed.apk"
mv "$stage/signed.apk" build/pocket-duel.apk
