#!/usr/bin/env bash
set -euo pipefail

CLUSTER_NAME="${KIND_CLUSTER_NAME:-collector}"

if ! command -v kind >/dev/null 2>&1; then
  echo "ERREUR: kind n'est pas installé." >&2
  exit 1
fi

if kind get clusters 2>/dev/null | grep -Fxq "$CLUSTER_NAME"; then
  kind delete cluster --name "$CLUSTER_NAME"
  echo "Cluster $CLUSTER_NAME supprimé."
else
  echo "Aucun cluster $CLUSTER_NAME à supprimer."
fi
