"""Exercise the real validator entrypoint without touching the filesystem."""
import contextlib
import io
import runpy
import unittest
from unittest.mock import patch


VALIDATOR = "infra/keycloak/validate-removed-paths.py"
DIRECTORY = "usr/lib/.build-id/ab"
LINK = DIRECTORY + "/" + "a" * 38


class ValidateRemovedPathsTest(unittest.TestCase):
    def assert_manifest(self, manifest, expected):
        with patch("sys.stdin", io.StringIO(manifest)):
            with contextlib.redirect_stdout(io.StringIO()):
                with self.assertRaises(SystemExit) as result:
                    runpy.run_path(VALIDATOR, run_name="__main__")
        self.assertEqual(result.exception.code, expected)

    def test_allowed_manifests(self):
        for manifest in ("", LINK + "\n", DIRECTORY + "\n" + LINK + ".1\n"):
            with self.subTest(manifest=manifest):
                self.assert_manifest(manifest, 0)

    def test_rejected_manifests(self):
        for manifest in (
            "usr/lib64/libc.so.6\n",
            DIRECTORY + "/../etc/passwd\n",
            "/" + LINK + "\n",
            LINK + ".oops\n",
            LINK + "\nopt/keycloak/data\n",
            "\n",
            DIRECTORY.upper() + "\n",
        ):
            with self.subTest(manifest=manifest):
                self.assert_manifest(manifest, 1)

    def test_import_does_not_execute(self):
        module = runpy.run_path(VALIDATOR)
        self.assertTrue(callable(module["main"]))
