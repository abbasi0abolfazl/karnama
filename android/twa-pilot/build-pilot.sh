#!/usr/bin/env bash
# Build a release APK signed with an owner-controlled, dedicated pilot key.
set -Eeuo pipefail
cd "$(dirname "$0")"
: "${ANDROID_HOME:?Set ANDROID_HOME to Android SDK (platform 36, build-tools 35.0.0)}"
: "${KARNAMA_PILOT_KEYSTORE:?Set absolute path to pilot keystore OUTSIDE repository}"
: "${KARNAMA_PILOT_KEY_ALIAS:=karnama-pilot}"
test -f "$KARNAMA_PILOT_KEYSTORE"
sdk_tools="$ANDROID_HOME/build-tools/35.0.0"
for bin in zipalign apksigner aapt; do test -x "$sdk_tools/$bin"; done
# apksigner prompts locally unless the owner passes the optional variables below.
./gradlew --no-daemon :app:assembleRelease
mkdir -p out
unsigned=app/build/outputs/apk/release/app-release-unsigned.apk
test -s "$unsigned"
"$sdk_tools/zipalign" -f -P 16 4 "$unsigned" out/aligned-unsigned.apk
pass_args=()
if [[ -n "${KARNAMA_PILOT_STORE_PASSWORD:-}" ]]; then
  pass_args+=(--ks-pass env:KARNAMA_PILOT_STORE_PASSWORD)
fi
if [[ -n "${KARNAMA_PILOT_KEY_PASSWORD:-}" ]]; then
  pass_args+=(--key-pass env:KARNAMA_PILOT_KEY_PASSWORD)
fi
"$sdk_tools/apksigner" sign --ks "$KARNAMA_PILOT_KEYSTORE" --ks-key-alias "$KARNAMA_PILOT_KEY_ALIAS" "${pass_args[@]}" --out out/karnama-twa-pilot.apk out/aligned-unsigned.apk
"$sdk_tools/apksigner" verify --verbose --print-certs out/karnama-twa-pilot.apk > out/signature.txt
"$sdk_tools/zipalign" -c -P 16 4 out/karnama-twa-pilot.apk
"$sdk_tools/aapt" dump badging out/karnama-twa-pilot.apk > out/badging.txt
"$sdk_tools/aapt" dump xmltree out/karnama-twa-pilot.apk AndroidManifest.xml > out/manifest-inspection.txt
python3 verify-apk-manifest.py out/manifest-inspection.txt
python3 generate-assetlinks.py out/signature.txt out/badging.txt out/assetlinks.json
(cd out && sha256sum karnama-twa-pilot.apk assetlinks.json > SHA256SUMS)
echo "APK and matching association: out/ (no server action performed)"
