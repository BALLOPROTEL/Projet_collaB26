# Keep the upstream Keycloak runtime and patch only the affected UBI RPMs.
FROM quay.io/keycloak/keycloak:26.8.2-4@sha256:b12c63c23040beff917078db3d32acfefae21383dc96362cd4b47dd7a9e3ec43 AS upstream
FROM registry.access.redhat.com/ubi9:latest@sha256:b53a088876cc7b894a4facb45f9e9833bd13f33c017208932ad24d263314c7b9 AS rpm-patch
USER 0
COPY --from=upstream / /mnt/rootfs/
RUN set -eu; \
    export LC_ALL=C; \
    find /mnt/rootfs -mindepth 1 -printf '%P\n' | sort -u > /tmp/paths-before; \
    rpm --root /mnt/rootfs -q glibc glibc-common glibc-langpack-en; \
    dnf -y --installroot=/mnt/rootfs --releasever=9 \
      --setopt=reposdir=/etc/yum.repos.d --disablerepo='*' \
      --enablerepo=ubi-9-baseos-rpms --enablerepo=ubi-9-appstream-rpms \
      --setopt=gpgcheck=1 --setopt=install_weak_deps=False --nodocs --best \
      upgrade glibc glibc-common glibc-langpack-en; \
    for package in glibc glibc-common glibc-langpack-en; do \
      evr=$(rpm --root /mnt/rootfs -q --qf '%{EPOCHNUM}:%{VERSION}-%{RELEASE}\n' "$package"); \
      python3 -c 'import rpm,sys; p,evr=sys.argv[1:]; epoch,vr=evr.split(":",1); version,release=vr.split("-",1); actual=(epoch,version,release); minimum=("0","2.34","290.el9_9.2"); print(p,evr,flush=True); sys.exit(0 if "\n" not in evr and rpm.labelCompare(actual,minimum)>=0 else 1)' "$package" "$evr"; \
    done; \
    dnf --installroot=/mnt/rootfs --releasever=9 clean all; \
    for binary in /usr/bin/dnf /usr/bin/microdnf /usr/bin/yum; do \
      test ! -e "/mnt/rootfs$binary"; \
    done; \
    find /mnt/rootfs -mindepth 1 -printf '%P\n' | sort -u > /tmp/paths-after; \
    comm -23 /tmp/paths-before /tmp/paths-after > /tmp/removed-paths; \
    if [ -s /tmp/removed-paths ]; then \
      echo 'RPM update removed original paths; overlay would be incomplete'; \
      cat /tmp/removed-paths; exit 1; \
    fi; \
    rm -f /tmp/paths-before /tmp/paths-after /tmp/removed-paths

# Preserve upstream metadata, entrypoint, and non-root runtime.
FROM upstream
COPY --from=rpm-patch /mnt/rootfs/ /

USER 1000

ENV KC_DB=dev-file
ENV KC_CACHE=local

COPY --chown=1000:0 infra/keycloak/collector-realm.json /opt/keycloak/data/import/collector-realm.json
COPY --chown=1000:0 infra/keycloak/collector-realm.json /opt/keycloak/realm/collector-realm.json

RUN /opt/keycloak/bin/kc.sh build