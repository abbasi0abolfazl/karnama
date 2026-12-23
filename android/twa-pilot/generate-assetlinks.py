#!/usr/bin/env python3
"""Generate a single pilot statement from the actual verified APK, never a guessed key."""
import json
import re
import sys
from pathlib import Path

PACKAGE = "com.abolfazlabbasi.karnama.pilot"

def generate(signature, badging):
    certs = re.findall(r"Signer #\d+ certificate SHA-256 digest:\s*([a-fA-F0-9]{64})", signature)
    if len(certs) != 1:
        raise ValueError("Expected one SHA-256 signing certificate")
    ids = re.findall(r"^package: name='([^']+)'", badging, re.M)
    if ids != [PACKAGE]:
        raise ValueError("Unexpected APK package")
    digest = certs[0].upper()
    fingerprint = ":".join(digest[i:i+2] for i in range(0, 64, 2))
    return [{"relation": ["delegate_permission/common.handle_all_urls"],
             "target": {"namespace": "android_app", "package_name": PACKAGE,
                        "sha256_cert_fingerprints": [fingerprint]}}]

if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit("usage: generate-assetlinks.py signature.txt badging.txt assetlinks.json")
    signature, badging, output = map(Path, sys.argv[1:])
    output.write_text(json.dumps(generate(signature.read_text(), badging.read_text()), indent=2) + "\n")
