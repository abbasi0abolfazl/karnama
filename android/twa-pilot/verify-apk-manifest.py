"""Check that the packaged (not just source) manifest includes the launch dependency."""
from pathlib import Path
import re
import sys

COMPONENT = "com.google.androidbrowserhelper.trusted.ManageDataLauncherActivity"
LAUNCHER = "com.abolfazlabbasi.karnama.pilot.LauncherActivity"

def verify(text):
    # aapt xmltree uses indentation to represent XML nesting.
    activities = []
    current = None
    for line in text.splitlines():
        indent = len(line) - len(line.lstrip())
        if current is not None and indent <= current[0]:
            current = None
        if re.match(r"\s*E: activity\s", line):
            current = (indent, [])
            activities.append(current)
        elif current is not None:
            current[1].append(line)

    def find_activity(name):
        matching = [lines for _, lines in activities if any(
            re.search(r'android:name\([^)]*\)="' + re.escape(name) + '"', line)
            for line in lines)]
        if len(matching) != 1:
            raise ValueError(f"Expected exactly one packaged activity: {name}")
        return "\n".join(matching[0])

    manage = find_activity(COMPONENT)
    for flag in ("enabled", "exported"):
        if not re.search(r"android:" + flag + r"\([^)]*\)=\(type 0x12\)0x0(?:\s|$)", manage):
            raise ValueError(f"Expected false for {COMPONENT} {flag}")
    if "E: intent-filter" in manage or "android:manageSpaceActivity" in text:
        raise ValueError("Unexpected site-settings entry")
    launcher = find_activity(LAUNCHER)
    if "android.intent.action.MAIN" not in launcher or "android.intent.category.LAUNCHER" not in launcher:
        raise ValueError("Missing launcher intent filter")

if __name__ == "__main__":
    verify(Path(sys.argv[1]).read_text())
    print("Packaged launcher and private helper component verified")
