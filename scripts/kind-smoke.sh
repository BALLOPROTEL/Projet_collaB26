#!/usr/bin/env bash
set -euo pipefail

CLUSTER_NAME="${KIND_CLUSTER_NAME:-collector}"
NAMESPACE="${K8S_NAMESPACE:-collector}"

for command_name in kubectl curl node; do
  command -v "$command_name" >/dev/null 2>&1 || {
    echo "ERREUR: commande manquante: $command_name" >&2
    exit 1
  }
done

kubectl config use-context "kind-$CLUSTER_NAME" >/dev/null

echo "=== Vérification Kubernetes ==="
kubectl wait \
  --for=condition=available \
  deployment \
  --all \
  -n "$NAMESPACE" \
  --timeout=120s

kubectl get pods -n "$NAMESPACE"
kubectl get services -n "$NAMESPACE"

echo "=== Recette microservices sur Kind ==="
API_URL="http://localhost:3000" \
CATALOG_URL="http://localhost:3001" \
LISTING_URL="http://localhost:3002" \
NOTIFICATION_URL="http://localhost:3003" \
KEYCLOAK_URL="http://localhost:8082" \
RABBITMQ_MANAGEMENT_URL="http://localhost:15674" \
FRONTEND_URL="http://localhost:5173" \
RABBITMQ_RUNTIME="kubernetes" \
K8S_NAMESPACE="$NAMESPACE" \
bash scripts/test-microservices.sh

echo "=== Validation Redis sur Kind ==="
API_URL="http://localhost:3000" \
CATALOG_URL="http://localhost:3001" \
KEYCLOAK_URL="http://localhost:8082" \
node scripts/test-redis-cache.mjs

echo
echo "============================================================"
echo "KIND SMOKE TEST: PASS"
echo "Pods/Services + microservices + Keycloak + RabbitMQ + Redis"
echo "============================================================"
