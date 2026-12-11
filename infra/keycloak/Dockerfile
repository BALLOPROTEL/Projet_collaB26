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
    python3 -c 'import pathlib,re; paths=pathlib.Path("/tmp/removed-paths").read_text().splitlines(); bad=[p for p in paths if not re.fullmatch(r"usr/lib/\.build-id/[0-9a-f]{2}(?:/[0-9a-f]{38}(?:\.[0-9]+)?)?",p)]; print("Unexpected removed paths:",bad); raise SystemExit(bool(bad))'; \
    sort -r /tmp/removed-paths > /tmp/removed-paths-reverse; \
    rm -f /tmp/paths-before /tmp/paths-after

# Preserve upstream metadata, entrypoint, and non-root runtime.
FROM upstream
COPY --from=rpm-patch /mnt/rootfs/ /
# COPY overlays files but does not propagate deletions from the RPM transaction.
# Reconcile only the validated paths, children before parents. No recursive deletion.
USER 0
COPY --from=rpm-patch /tmp/removed-paths-reverse /tmp/removed-build-ids
RUN set -eu; \
    while IFS= read -r path; do \
      case "$path" in usr/lib/.build-id/*) ;; *) exit 1 ;; esac; \
      if [ -L "/$path" ]; then rm -- "/$path"; \
      elif [ -d "/$path" ]; then rmdir -- "/$path"; \
      elif [ -e "/$path" ]; then echo "Unexpected non-link build-id entry: $path"; exit 1; fi; \
      test ! -e "/$path"; test ! -L "/$path"; \
    done < /tmp/removed-build-ids; \
    rm -- /tmp/removed-build-ids; \
    for binary in /usr/bin/dnf /usr/bin/microdnf /usr/bin/yum; do test ! -e "$binary"; done

USER 1000

ENV KC_DB=dev-file
ENV KC_CACHE=local

COPY --chown=1000:0 infra/keycloak/collector-realm.json /opt/keycloak/data/import/collector-realm.json
COPY --chown=1000:0 infra/keycloak/collector-realm.json /opt/keycloak/realm/collector-realm.json

RUN /opt/keycloak/bin/kc.sh build