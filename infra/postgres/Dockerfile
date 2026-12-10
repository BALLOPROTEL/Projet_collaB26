FROM golang:1.27.5-alpine3.24 AS builder

# gosu 1.20 : commit amont immuable, go.mod et go.sum versionnés par le mainteneur.
ADD https://github.com/tianon/gosu.git#29b939aa5bd4dc588af765b8248f6e39150d2565 /src/gosu
WORKDIR /src/gosu
RUN sha256sum go.mod go.sum > /tmp/gosu-lock.sha256 \
 && go mod download \
 && go mod verify \
 && CGO_ENABLED=0 go build -mod=readonly -trimpath -o /out/gosu . \
 && sha256sum -c /tmp/gosu-lock.sha256 \
 && /out/gosu --version

FROM postgres:16-alpine

USER root
RUN apk upgrade --no-cache

COPY --from=builder /out/gosu /usr/local/bin/gosu

RUN gosu --version \
 && chown postgres:postgres "$PGDATA" \
 && chmod 700 "$PGDATA"

USER postgres
