# The official monitoring tools, built again from their official source with a Go version
# without known HIGH findings. Used by scripts/gcp/build-monitoring-images.sh
FROM golang:1.27.5-trixie AS source
ENV CGO_ENABLED=0 GOTOOLCHAIN=local GOFLAGS=-mod=mod
WORKDIR /src
COPY build.sh /

FROM source AS build-prometheus
RUN bash /build.sh prometheus/prometheus v3.17.0 09044a3c117f4690a75518ae0ef591a9c7181939 web/ui ./cmd/prometheus ./cmd/promtool

FROM source AS build-alertmanager
RUN bash /build.sh prometheus/alertmanager v0.35.1 cc2a702d3833dcdb115465827b2820cdef8a0a38 ui/app ./cmd/alertmanager ./cmd/amtool

FROM source AS build-node
RUN bash /build.sh prometheus/node_exporter v1.13.1 0192dd896337e6eeb5935024cd5d8aec431caf3a - .

FROM source AS build-blackbox
RUN bash /build.sh prometheus/blackbox_exporter v0.30.0 7e14eb2dbd65c994e7246622061ff61a33f942d2 - .

FROM source AS build-mongodb
RUN bash /build.sh percona/mongodb_exporter v0.56.0 f12fe1b6952b0416ea275841357d50a6c0cd8525 - .

# Keeps only the Prometheus data source, the one this project uses. Its server part is built
# again, so the publisher's signature no longer fits; values.yaml allows exactly this plugin.
FROM source AS build-grafana
RUN bash /build.sh grafana/grafana-prometheus-datasource v13.4.0 eb7c60464b6c77ab4080f2546509fa3ba756c4ea - ./pkg
COPY --from=grafana/grafana:13.4.1-distroless@sha256:f7c88e29d25c4fa73c4fdce494830fa7141a7ade75d1afcb03df277590eddf4c / /rootfs/
RUN set -e; cd /rootfs/usr/share/grafana/data/plugins-bundled; \
    find . -name 'gpx_*' | cut -d/ -f2 | sort -u | grep -vx prometheus | xargs rm -r; \
    rm prometheus/MANIFEST.txt; \
    install -m 755 /out/pkg "$(find prometheus -name 'gpx_*_linux_amd64')"

FROM gcr.io/distroless/static-debian13:nonroot AS base

FROM base AS prometheus
COPY --from=build-prometheus /src/LICENSE /src/NOTICE /
COPY --from=build-prometheus /out/ /bin/
WORKDIR /prometheus
ENTRYPOINT ["/bin/prometheus"]

FROM base AS alertmanager
COPY --from=build-alertmanager /src/LICENSE /src/NOTICE /
COPY --from=build-alertmanager /out/ /bin/
WORKDIR /alertmanager
ENTRYPOINT ["/bin/alertmanager"]

FROM base AS node-exporter
COPY --from=build-node /src/LICENSE /src/NOTICE /
COPY --from=build-node /out/ /bin/
ENTRYPOINT ["/bin/node_exporter"]

FROM base AS blackbox-exporter
COPY --from=build-blackbox /src/LICENSE /src/NOTICE /
COPY --from=build-blackbox /out/ /bin/
ENTRYPOINT ["/bin/blackbox_exporter"]

FROM base AS mongodb-exporter
COPY --from=build-mongodb /src/LICENSE /
COPY --from=build-mongodb /out/ /
ENTRYPOINT ["/mongodb_exporter"]

FROM scratch AS grafana
COPY --from=build-grafana /rootfs/ /
ENV PATH=/usr/share/grafana/bin:/usr/bin:/bin SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt \
    GF_PATHS_CONFIG=/etc/grafana/grafana.ini GF_PATHS_HOME=/usr/share/grafana \
    GF_PATHS_DATA=/var/lib/grafana GF_PATHS_PLUGINS=/var/lib/grafana/plugins \
    GF_PATHS_LOGS=/var/log/grafana GF_PATHS_PROVISIONING=/etc/grafana/provisioning
WORKDIR /usr/share/grafana
USER 472
ENTRYPOINT ["/usr/share/grafana/bin/grafana", "server", "--homepath=/usr/share/grafana", "--config=/etc/grafana/grafana.ini", "--packaging=docker"]
CMD ["cfg:default.log.mode=console"]
