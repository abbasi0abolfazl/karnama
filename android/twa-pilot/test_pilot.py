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
