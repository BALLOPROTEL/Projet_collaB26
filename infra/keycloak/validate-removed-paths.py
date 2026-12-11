"""Fail closed unless removed paths are obsolete ELF build-id entries."""
import re
import sys
from pathlib import Path


BUILD_ID_PATH = re.compile(
    r"usr/lib/\.build-id/[0-9a-f]{2}(?:/[0-9a-f]{38}(?:\.[0-9]+)?)?"
)


def main():
    paths = Path(sys.argv[1]).read_text(encoding="utf-8").splitlines()
    bad = [path for path in paths if not BUILD_ID_PATH.fullmatch(path)]
    print("Unexpected removed paths:", bad)
    return int(bool(bad))


if __name__ == "__main__":
    sys.exit(main())
