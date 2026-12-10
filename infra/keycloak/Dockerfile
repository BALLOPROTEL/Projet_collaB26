FROM quay.io/keycloak/keycloak:26.8.2-4

USER 1000

ENV KC_DB=dev-file
ENV KC_CACHE=local

COPY --chown=1000:0 infra/keycloak/collector-realm.json /opt/keycloak/data/import/collector-realm.json
COPY --chown=1000:0 infra/keycloak/collector-realm.json /opt/keycloak/realm/collector-realm.json

RUN /opt/keycloak/bin/kc.sh build