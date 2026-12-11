#!/usr/bin/env bash
# Explicitly for a NEW database or isolated CI. Never rotates an existing DB.
set +x
set -euo pipefail
umask 077
if [[ $# -ne 2 || ( "$1" != "--compose" && "$1" != "--kind" ) ]]; then
  echo "Usage: bash scripts/prepare-postgres-env.sh --compose .env | --kind /private/path/postgres.env" >&2
  exit 2
fi
mode="$1"
target="$2"
if [[ -e "$target" || -L "$target" ]]; then
  echo "Refus: le fichier cible existe déjà. Conserver les identifiants existants." >&2
  exit 1
fi
random_password() {
  od -An -v -N 24 -tx1 /dev/urandom | tr -d '[:space:]'
}
catalog="$(random_password)"
listing="$(random_password)"
if [[ ! "$catalog" =~ ^[0-9a-f]{48}$ || ! "$listing" =~ ^[0-9a-f]{48}$ || "$catalog" == "$listing" ]]; then
  echo "ERREUR: génération PostgreSQL invalide." >&2
  exit 1
fi
set -o noclobber
if [[ "$mode" == "--compose" ]]; then
  printf 'CATALOG_DB_PASSWORD=%s\nLISTING_DB_PASSWORD=%s\n' "$catalog" "$listing" > "$target"
else
  printf 'catalog-db-password=%s\nlisting-db-password=%s\n' "$catalog" "$listing" > "$target"
fi
echo "Fichier d'identifiants PostgreSQL créé (permissions restreintes)."
