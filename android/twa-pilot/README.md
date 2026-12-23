# Karnama Android TWA pilot

This **opt-in pilot** is separate from the production PWA. It does not change the web UI, service worker, PWA manifest, backend, database, Compose, nginx, or the release branch. Android package: `com.abolfazlabbasi.karnama.pilot`; launcher label: کارنما آزمایشی. The app uses Android Browser Helper's Trusted Web Activity (TWA) against the existing HTTPS origin. If origin verification fails, fallback is a **Custom Tab with visible browser UI**, not a WebView. It does not claim to be an offline native application.

## Isolation and limitations

- No Android App Links/auto-verify VIEW filters, no notification delegation service, no native microphone or file API bridge, no app data backup, no cleartext traffic. The pilot launches from its own icon only. Existing PWA installation remains available. Browser permission dialogs control microphone and web notifications.
- **Browser data are not isolated by an Android package name.** If the TWA launches Chrome in the same Android profile and origin, cookies, IndexedDB, service worker, web push subscription and login state can be shared with the browser/PWA. This is deliberate reuse, not a new data store. Don't clear site data or revoke browser permissions to uninstall the pilot. Changes to actual tasks will sync to the existing production account. For strictly separate pilot data use a separate Android user/profile or another device and a dedicated test account, or an isolated staging origin/database. Until such a staging instance exists, do not confuse this with data isolation.
- Notification delegation is disabled so the pilot will not intentionally redirect the PWA's browser notifications into its own Android notification service. Browser notification delivery must be checked in a real-device test; no claim of separately branded APK notifications.
- Persian dictation is still the existing browser Web Speech API with `fa-IR`. No additional AI API, STT service or paid service is introduced. A browser/OS speech service and network/locale support may be required. Browser audio permission and actual spoken results require a real microphone test.
- The pilot preserves the page's current web UI. No feature removal or independent web bundle.

## 0.1.1 startup repair (Android 13 crash)

The 0.1.0 APK crashed with `IllegalArgumentException: Component class R.q does not exist` at `setComponentEnabledSetting`. The actual old APK DEX identifies R.q as the helper component handling `SITE_SETTINGS_SHORTCUT`; its manifest did not declare that component. [Android Browser Helper 2.8.0 source](https://github.com/GoogleChrome/android-browser-helper/blob/android-browser-helper-2.8.0/androidbrowserhelper/src/main/java/com/google/androidbrowserhelper/trusted/ManageDataLauncherActivity.java) toggles it unconditionally during launch, even if the pilot does not want the shortcut. Register the component disabled/non-exported, with no intent filter or manage-space entry. After helper startup, remove the dynamic shortcut and disable the component again. Disable minification for this small diagnostic pilot to preserve readable traces; that alone would not fix the missing declaration. No trust/security checks are bypassed.

This rebuild is not a production PWA update. Android 13 device acceptance: install the signed APK, resolve the launcher with PackageManager, cold launch three times, verify visible browser content and no new crash, then confirm the existing PWA still opens. Fullscreen TWA requires the actual signer association; Custom Tab fallback is not full TWA. Do not clear Chrome/PWA data, sign out, or alter web notification settings. A signer change requires uninstalling only the old pilot or using the original signing key. Never uninstall the PWA.

## Source and build

Generated from Bubblewrap **1.28.1**, from the pinned release branch commit `7688d4b8f5c1d582f9ecb02403694d4e03c7b9d5`, using the existing manifest and icons. Then hardened launcher-only intent handling, Custom Tabs fallback, no notification delegation and no app backup. Android Browser Helper 2.8.0; AGP 8.9.1, Gradle 8.11.1 wrapper checksum pinned, compile/target SDK 36, minimum SDK 24. No telemetry or native speech SDK was added.

Build with JDK 17 or 21 and an Android SDK including platform 36, build tools 35.0.0, and platform tools. Keep the keystore locally outside this repository. Example (interactive; never commit passwords or the private key):

```bash
cd android/twa-pilot
python3 -m unittest -v test_pilot
sdkmanager "platforms;android-36" "build-tools;35.0.0" "platform-tools"
mkdir -p ~/.local/share/karnama-pilot
chmod 700 ~/.local/share/karnama-pilot
# Run only if this dedicated pilot key DOES NOT exist:
keytool -genkeypair -storetype PKCS12 -keystore ~/.local/share/karnama-pilot/pilot.p12 \
  -alias karnama-pilot -keyalg RSA -keysize 2048 -validity 3650
export KARNAMA_PILOT_KEYSTORE="$HOME/.local/share/karnama-pilot/pilot.p12"
./build-pilot.sh
```

If the key exists, reuse it; don't overwrite it. Output: `out/karnama-twa-pilot.apk`, `out/assetlinks.json`, `out/SHA256SUMS`, and certificate/manifest inspection logs. The association is derived from **the APK signing certificate**, not a debug, upload or assumed key. A locally rebuilt APK signed by a different key must have its own matching association; uninstalling the earlier pilot may be necessary. Production distribution requires deliberate key ownership and a separate acceptance decision.

## Activation (opt-in, owner-controlled)

Full-screen TWA requires the site to serve a matching Digital Asset Links statement at:

`https://karnama.abolfazlabbasi.com/.well-known/assetlinks.json`

At preparation time the endpoint returned 404. The APK alone can launch a Custom Tab fallback, which is **not verified TWA**. Publish only the generated JSON for this APK, after checking existing statements, with HTTP 200, valid TLS, application/json and no redirects. Never overwrite other app associations. The pilot does not require deploying this branch, a server rebuild, site JS/manifest/service worker change, or any database/network settings changes.

For a reversible short pilot on the current containerized server, see `activate-pilot.md`: copy just the signed APK's JSON into the existing web container, after checks and explicit owner approval. This is intentionally ephemeral (will disappear on **container recreation**, not necessarily normal restart). If an existing file or any unexpected result appears, stop. Do not edit host nginx, disable TLS verification, restart Docker, reset DB, clear web/browser caches, or change Compose override. For a lasting association, decide a durable deployment after the pilot.

## 7-day acceptance

Use the pilot icon, not Chrome's address bar or the original PWA icon. Observe a real full-screen TWA with no address bar after verification. Keep the PWA installed. Perform these checks on a physical Android phone using its normal supported Chrome; compare baseline PWA and pilot on the same phone/version using only test records.

| Case | Acceptance |
|---|---|
| Installation | APK signature verified; distinct name/icon/package; PWA still opens from own icon; ordinary HTTPS links are not claimed by pilot |
| TWA association | HTTPS 200 and exact signing fingerprint; no toolbar on own origin; external OAuth pages safely in browser; no hidden WebView |
| Persian speech | Allow/deny/retry microphone; title and detail dictation; partial/final Persian text; parse a disposable task such as «فردا ساعت ده مرور گزارش»; manual editing still works |
| Notifications | Existing PWA notifications on the test device still work; receive a test due reminder after the pilot is backgrounded; no duplicate or missing reminder |
| Data and offline | Confirm existing workspaces/tasks visible; airplane mode on a previously loaded session; queue a disposable task edit; reconnect and verify no duplicate + correct history |
| Persian UI | Date picker, workspace/habit tabs, edit history, mobile layout, back navigation |
| Lifecycle | Background, reopen, screen lock, browser update, process eviction; no accidental loss of unsynced edits |
| Uninstall | Uninstall only the pilot package; don't clear Chrome/PWA site data; existing PWA still works |

Record device, Android/Chrome versions, date/time (Tehran), result, and screenshots with sensitive data omitted. Treat failure in speech, notifications, sync, login or unchanged PWA behavior as NO-GO. Revisit after 7 days of use, not immediately after an HTTP 200. No production promotion is automatic.
