#!/usr/bin/env bash
# Same isolated test recipe for GitHub Actions and Jenkins; no host workspace mount.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p coverage
output=$(mktemp coverage/python-coverage.XXXXXX)
trap 'rm -f "$output"' EXIT
rm -f coverage/python-coverage.xml
tar -cf - infra/keycloak/validate-removed-paths.py tests/keycloak/test_validate_removed_paths.py tests/keycloak/coverage.ini tests/keycloak/coverage-requirements.txt |
  docker run --rm -i --cap-drop=ALL --security-opt=no-new-privileges python:3.12-slim-bookworm sh -ec '
    mkdir -p /tmp/validator-tests
    cd /tmp/validator-tests
    tar --no-same-owner -xf -
    python -m pip --disable-pip-version-check install --no-cache-dir --no-deps --require-hashes -r tests/keycloak/coverage-requirements.txt >&2
    python -m coverage run --rcfile=tests/keycloak/coverage.ini -m unittest discover -s tests/keycloak -p test_validate_removed_paths.py -v >&2
    python -m coverage report --rcfile=tests/keycloak/coverage.ini >&2
    python -m coverage xml --rcfile=tests/keycloak/coverage.ini -o /tmp/python-coverage.xml >&2
    cat /tmp/python-coverage.xml
  ' > "$output"
[[ -s "$output" ]]
mv -- "$output" coverage/python-coverage.xml
