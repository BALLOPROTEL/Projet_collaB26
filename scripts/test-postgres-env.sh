#!/usr/bin/env bash
set +x
set -euo pipefail
script="$(cd "$(dirname "$0")" && pwd)/prepare-postgres-env.sh"
dir="$(mktemp -d)"
trap 'rm -rf -- "$dir"' EXIT
bash "$script" --compose "$dir/compose.env"
[[ "$(stat -c '%a' "$dir/compose.env")" = 600 ]]
grep -Eq '^CATALOG_DB_PASSWORD=[0-9a-f]{48}$' "$dir/compose.env"
grep -Eq '^LISTING_DB_PASSWORD=[0-9a-f]{48}$' "$dir/compose.env"
[[ "$(cut -d= -f2 "$dir/compose.env" | sort -u | wc -l)" -eq 2 ]]
cp "$dir/compose.env" "$dir/original"
if bash "$script" --compose "$dir/compose.env"; then
  echo "ERREUR: écrasement du fichier accepté" >&2
  exit 1
fi
cmp -s "$dir/compose.env" "$dir/original"
ln -s "$dir/not-created" "$dir/link"
if bash "$script" --kind "$dir/link"; then
  echo "ERREUR: lien symbolique accepté" >&2
  exit 1
fi
[[ ! -e "$dir/not-created" ]]
bash "$script" --kind "$dir/kind.env"
[[ "$(stat -c '%a' "$dir/kind.env")" = 600 ]]
grep -Eq '^catalog-db-password=[0-9a-f]{48}$' "$dir/kind.env"
grep -Eq '^listing-db-password=[0-9a-f]{48}$' "$dir/kind.env"
[[ "$(cut -d= -f2 "$dir/kind.env" | sort -u | wc -l)" -eq 2 ]]
echo "POSTGRES CREDENTIAL GENERATOR: PASS"
