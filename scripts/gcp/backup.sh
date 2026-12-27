#!/usr/bin/env bash
# Backs up the MongoDB disk, and proves that a backup can be read.
#   bash scripts/gcp/backup.sh create         new snapshot of the running database
#   bash scripts/gcp/backup.sh list
#   bash scripts/gcp/backup.sh test [name]    restores a snapshot (default: the newest) to a temporary disk,
#                                             compares the documents with the live database and cleans up
set -euo pipefail
k() { kubectl -n easyshop-gcp "$@"; }
count='const s=require("fs").readFileSync("/mnt/secrets/root-password","utf8").trim();
if(db.getSiblingDB("admin").auth("root",s).ok!==1)quit(1);
const d=db.getSiblingDB("easyshop");
print(d.getCollectionNames().filter(c=>!c.startsWith("system.")).sort().map(c=>c+"="+d[c].countDocuments()).join(" "))'
url='mongodb://127.0.0.1:27017/?directConnection=true'

case "${1:-}" in
create)
  kubectl apply -f - <<'Y'
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshotClass
metadata: { name: easyshop }
driver: pd.csi.storage.gke.io
deletionPolicy: Retain # deleting the Kubernetes object keeps the snapshot
Y
  name=mongodb-$(date -u +%Y%m%d-%H%M%S)
  k create -f - <<Y
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshot
metadata: { name: $name }
spec:
  volumeSnapshotClassName: easyshop
  source: { persistentVolumeClaimName: data-mongodb-0 }
Y
  k wait "volumesnapshot/$name" --for=jsonpath='{.status.readyToUse}'=true --timeout=10m
  ;;
list)
  k get volumesnapshot --sort-by=.metadata.creationTimestamp
  ;;
test)
  name=${2:-$(k get volumesnapshot --sort-by=.metadata.creationTimestamp -o name | tail -1 | cut -d/ -f2)}
  [ -n "$name" ] || { echo "No snapshot. Run: $0 create" >&2; exit 1; }
  image=$(k get statefulset mongodb -o jsonpath='{.spec.template.spec.containers[0].image}')
  trap 'k delete pod/restore-test pvc/restore-test --ignore-not-found --wait=true >/dev/null' EXIT
  k apply -f - <<Y
apiVersion: v1
kind: PersistentVolumeClaim
metadata: { name: restore-test }
spec:
  storageClassName: standard-rwo # this disk is deleted with its claim
  accessModes: [ReadWriteOnce]
  dataSource: { apiGroup: snapshot.storage.k8s.io, kind: VolumeSnapshot, name: $name }
  resources: { requests: { storage: 10Gi } }
---
apiVersion: v1
kind: Pod
metadata: { name: restore-test }
spec:
  restartPolicy: Never
  serviceAccountName: mongodb
  automountServiceAccountToken: false
  securityContext: { runAsNonRoot: true, runAsUser: 999, runAsGroup: 999, fsGroup: 999, seccompProfile: { type: RuntimeDefault } }
  containers:
    - name: mongodb
      image: $image
      command: [mongod]
      # Starts the copy alone and read-only, up to its last written operation.
      args: [--bind_ip, 127.0.0.1, --dbpath, /data/db, --auth, --wiredTigerCacheSizeGB, "0.25", --setParameter, recoverFromOplogAsStandalone=true]
      env: [{ name: HOME, value: /tmp }]
      readinessProbe:
        exec: { command: [mongosh, --quiet, --norc, "$url", --eval, "quit(db.adminCommand({ping:1}).ok === 1 ? 0 : 1)"] }
        periodSeconds: 5
        timeoutSeconds: 10
      securityContext: { allowPrivilegeEscalation: false, readOnlyRootFilesystem: true, capabilities: { drop: [ALL] } }
      volumeMounts:
        - { name: data, mountPath: /data/db }
        - { name: secrets, mountPath: /mnt/secrets, readOnly: true }
        - { name: tmp, mountPath: /tmp }
  volumes:
    - { name: data, persistentVolumeClaim: { claimName: restore-test } }
    - { name: secrets, csi: { driver: secrets-store-gke.csi.k8s.io, readOnly: true, volumeAttributes: { secretProviderClass: mongodb } } }
    - { name: tmp, emptyDir: { sizeLimit: 128Mi } }
Y
  k wait pod/restore-test --for=condition=Ready --timeout=8m || { k describe pod restore-test | tail -15; k logs restore-test --tail 15; exit 1; }
  live=$(k exec mongodb-0 -c mongodb -- mongosh --quiet --norc "$url" --eval "$count")
  copy=$(k exec restore-test -- mongosh --quiet --norc "$url" --eval "$count")
  printf 'snapshot  %s\nlive      %s\nrestored  %s\n' "$name" "$live" "$copy"
  [ "$live" = "$copy" ] && echo "RESTORE OK" || { echo "DIFFERENT (normal if data changed after the snapshot)"; exit 2; }
  ;;
*) sed -n '2,6p' "$0"; exit 1 ;;
esac
