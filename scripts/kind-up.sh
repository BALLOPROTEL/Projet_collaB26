#!/usr/bin/env bash
set -euo pipefail

CLUSTER_NAME="${KIND_CLUSTER_NAME:-collector}"
NAMESPACE="${K8S_NAMESPACE:-collector}"

require() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "ERREUR: commande manquante: $1" >&2
    exit 1
  }
}

for command_name in docker kind kubectl; do
  require "$command_name"
done

echo "=== Collector.shop / Kind ==="
echo "Cluster: $CLUSTER_NAME"

if kind get clusters 2>/dev/null | grep -Fxq "$CLUSTER_NAME"; then
  if [[ "${KIND_RECREATE:-0}" != "1" ]]; then
    echo "ERREUR: cluster existant. Sauvegarder les données, puis confirmer explicitement KIND_RECREATE=1 si le cluster de démo est jetable." >&2
    exit 1
  fi
  echo "Recréation explicitement autorisée du cluster de démonstration."
  kind delete cluster --name "$CLUSTER_NAME"
fi

echo "=== Libération des ports Docker Compose ==="
if docker compose config -q >/dev/null 2>&1; then
  docker compose down --remove-orphans
else
  echo "Configuration Compose absente/incomplète : arrêt non effectué. Libérer manuellement les ports si nécessaire."
fi

echo "=== Construction des images Collector.shop ==="
docker build -t collector-keycloak:kind -f infra/keycloak/Dockerfile .
docker build -t collector-catalog-service:kind -f services/catalog-service/Dockerfile .
docker build -t collector-listing-service:kind -f services/listing-service/Dockerfile .
docker build -t collector-notification-service:kind -f services/notification-service/Dockerfile .
docker build -t collector-api-gateway:kind -f services/api-gateway/Dockerfile .
docker build -t collector-web:kind -f apps/web/Dockerfile .

echo "=== Création du cluster Kind ==="
kind create cluster \
  --name "$CLUSTER_NAME" \
  --config infra/k8s/kind-config.yaml \
  --wait 120s

kubectl config use-context "kind-$CLUSTER_NAME" >/dev/null

echo "=== Chargement des images dans Kind ==="
for image in \
  collector-keycloak:kind \
  collector-catalog-service:kind \
  collector-listing-service:kind \
  collector-notification-service:kind \
  collector-api-gateway:kind \
  collector-web:kind
do
  kind load docker-image "$image" --name "$CLUSTER_NAME"
done

echo "=== Déploiement Kubernetes ==="
# Fresh cluster only. Credentials are generated outside the Git manifests.
kubectl apply -f infra/k8s/00-namespace.yaml
secret_dir="$(mktemp -d)"
trap 'rm -rf -- "$secret_dir"' EXIT
bash scripts/prepare-postgres-env.sh --kind "$secret_dir/postgres.env"
kubectl -n "$NAMESPACE" create secret generic collector-postgres-secrets --from-env-file="$secret_dir/postgres.env"
rm -rf -- "$secret_dir"
trap - EXIT
kubectl apply -k infra/k8s

echo "=== Attente des Deployments ==="
if ! kubectl wait \
  --for=condition=available \
  deployment \
  --all \
  -n "$NAMESPACE" \
  --timeout=300s
then
  echo "ERREUR: tous les Deployments ne sont pas devenus disponibles."
  kubectl get pods -n "$NAMESPACE" -o wide || true
  kubectl get events -n "$NAMESPACE" --sort-by=.lastTimestamp | tail -n 40 || true
  exit 1
fi

echo
kubectl get pods -n "$NAMESPACE" -o wide
echo
kubectl get services -n "$NAMESPACE"

echo
echo "============================================================"
echo "KIND DEPLOYMENT: READY"
echo "Frontend  : http://localhost:5173"
echo "Gateway   : http://localhost:3000"
echo "Keycloak  : http://localhost:8082"
echo "RabbitMQ  : http://localhost:15674"
echo "============================================================"
