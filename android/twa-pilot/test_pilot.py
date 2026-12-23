import importlib.util
from pathlib import Path
import json
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent
ns = "{http://schemas.android.com/apk/res/android}"
spec = importlib.util.spec_from_file_location("dal", ROOT / "generate-assetlinks.py")
dal = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dal)

manifest_spec = importlib.util.spec_from_file_location("apk_manifest", ROOT / "verify-apk-manifest.py")
apk_manifest = importlib.util.module_from_spec(manifest_spec)
manifest_spec.loader.exec_module(apk_manifest)

class PilotTests(unittest.TestCase):
    def setUp(self):
        self.config = json.loads((ROOT / "twa-manifest.json").read_text())
        self.app = ET.parse(ROOT / "app/src/main/AndroidManifest.xml").getroot().find("application")

    def test_origin_and_isolated_package(self):
        self.assertEqual(self.config["packageId"], dal.PACKAGE)
        self.assertEqual(self.config["host"], "karnama.abolfazlabbasi.com")
        self.assertEqual(self.config["startUrl"], "/")
        self.assertEqual(self.config["fallbackType"], "customtabs")
        self.assertFalse(self.config["enableNotifications"])
        self.assertFalse(self.config["enableSiteSettingsShortcut"])
        self.assertEqual(self.config["additionalTrustedOrigins"], [])

    def test_no_link_takeover_or_notification_delegate(self):
        self.assertFalse(self.app.findall(".//intent-filter[@" + ns + "autoVerify='true']"))
        actions = [x.attrib.get(ns + "name") for x in self.app.findall(".//action")]
        self.assertNotIn("android.intent.action.VIEW", actions)
        self.assertNotIn("android.support.customtabs.trusted.TRUSTED_WEB_ACTIVITY_SERVICE", actions)
        self.assertEqual(self.app.attrib[ns + "allowBackup"], "false")
        self.assertEqual(self.app.attrib[ns + "usesCleartextTraffic"], "false")

    def test_abh_28_launch_component_is_private(self):
        # ABH 2.8.0 unconditionally calls setComponentEnabledSetting on this
        # component. Omitting it causes IllegalArgumentException on launch.
        activity = self.app.find("activity[@" + ns + "name='com.google.androidbrowserhelper.trusted.ManageDataLauncherActivity']")
        self.assertIsNotNone(activity)
        self.assertEqual(activity.get(ns + "enabled"), "false")
        self.assertEqual(activity.get(ns + "exported"), "false")
        self.assertIsNone(activity.find("intent-filter"))
        self.assertIsNone(self.app.get(ns + "manageSpaceActivity"))
        launcher = (ROOT / "app/src/main/java/com/abolfazlabbasi/karnama/pilot/LauncherActivity.java").read_text()
        self.assertIn("super.launchTwa();", launcher)
        self.assertIn("ManageDataLauncherActivity.SITE_SETTINGS_SHORTCUT_ID", launcher)
        self.assertIn("PackageManager.COMPONENT_ENABLED_STATE_DISABLED", launcher)
        self.assertIn("minifyEnabled false", (ROOT / "app/build.gradle").read_text())

    def test_packaged_manifest_gate(self):
        fixture = """
      E: activity (line=1)
        A: android:name(0x01010003)="com.abolfazlabbasi.karnama.pilot.LauncherActivity"
        E: intent-filter (line=2)
          E: action (line=3)
            A: android:name(0x01010003)="android.intent.action.MAIN"
          E: category (line=4)
            A: android:name(0x01010003)="android.intent.category.LAUNCHER"
      E: activity (line=5)
        A: android:name(0x01010003)="com.google.androidbrowserhelper.trusted.ManageDataLauncherActivity"
        A: android:enabled(0x0101000e)=(type 0x12)0x0
        A: android:exported(0x01010010)=(type 0x12)0x0
"""
        apk_manifest.verify(fixture)
        for broken in (
            fixture.replace(apk_manifest.COMPONENT, "R.q"),
            fixture.replace("0x01010010)=(type 0x12)0x0", "0x01010010)=(type 0x12)0xffffffff"),
            fixture.replace("android.intent.category.LAUNCHER", "android.intent.category.DEFAULT"),
        ):
            with self.assertRaises(ValueError):
                apk_manifest.verify(broken)

    def test_dal_from_actual_certificate_only(self):
        sig = "Signer #1 certificate SHA-256 digest: " + "ab"*32
        badging = "package: name='" + dal.PACKAGE + "' versionCode='1'"
        target = dal.generate(sig, badging)[0]["target"]
        self.assertEqual(target["package_name"], dal.PACKAGE)
        self.assertEqual(target["sha256_cert_fingerprints"], [":".join(["AB"]*32)])
        with self.assertRaises(ValueError):
            dal.generate(sig, badging.replace(dal.PACKAGE, "other.app"))
        with self.assertRaises(ValueError):
            dal.generate(sig + "\n" + sig, badging)
        with self.assertRaises(ValueError):
            dal.generate("no certificate", badging)

if __name__ == "__main__":
    unittest.main()
