FROM golang:1.27.5-alpine3.24 AS builder

RUN apk add --no-cache git=2.54.1-r0
RUN CGO_ENABLED=0 GOBIN=/out go install github.com/tianon/gosu@1.20

FROM postgres:16-alpine

USER root
RUN apk upgrade --no-cache

COPY --from=builder /out/gosu /usr/local/bin/gosu

RUN gosu --version \
 && chown postgres:postgres "$PGDATA" \
 && chmod 700 "$PGDATA"

USER postgres
