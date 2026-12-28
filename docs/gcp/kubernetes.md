# Kubernetes guide

State on 28 December 2026: GKE 1.36.6, one zonal cluster, one `e2-standard-4` node with private addresses.

![Kubernetes workloads](../images/gcp-kubernetes.svg)

## Workloads in easyshop-gcp

| Kind | Name | Purpose |
| --- | --- | --- |
| Deployment | `app` | shop, two pods, one replaced at a time |
| HorizontalPodAutoscaler | `app` | two to three pods, target 600m CPU for each pod |
| PodDisruptionBudget | `app` | one pod stays during maintenance |
| StatefulSet | `mongodb` | database, one member of the replica set `rs0` |
| Job | `migration` | imports the catalogue at each sync. Safe to repeat |
| CronJob | `retention` | clean-up of personal data at 03:30 UTC. In Git, not deployed yet |
| Service | `app`, `mongodb` | ports 3000 and 27017, inside the cluster only |
| ConfigMap | `launcher`, `mongodb-init` | start script of the shop, first setup of the database |
| SecretProviderClass | `app`, `mongodb` | names of the secrets in Secret Manager |
| ServiceAccount | `app`, `mongodb` | identity for Secret Manager. No Kubernetes token in the pods |

## Resources

| Container | CPU request, limit | Memory request, limit |
| --- | --- | --- |
| `app` | 250m, 1 | 384 Mi, 768 Mi |
| `mongodb` | 250m, 1 | 512 Mi, 1536 Mi |
| `migration` | 100m, 500m | 128 Mi, 384 Mi |
| `retention` | 50m, 500m | 96 Mi, 256 Mi |
| Quota of the namespace | 1500m, 5 | 3 Gi, 6 Gi, and eight pods |

## Health checks

| Container | Start | Alive | Ready |
| --- | --- | --- | --- |
| `app` | `/api/health`, up to 2 minutes | `/api/health`, restart after 6 failures | `/api/health?ready=1`, needs MongoDB |
| `mongodb` | ping, up to 5 minutes | ping, restart after 5 failures | is the primary member |

## Storage

| Claim | Class | Size | After deletion of the claim |
| --- | --- | --- | --- |
| `data-mongodb-0` | `easyshop-retain`, `pd-balanced` | 10 GB | the disk stays |
| Prometheus | `standard-rwo` | 10 GB, seven days or 8 GB of metrics | the disk is deleted |

## Security

- Pod Security `restricted`: no root, no privilege escalation, no Linux capabilities. The root file systems are read-only.
- Secrets arrive as files through Workload Identity. There is no Kubernetes Secret with a shop password.
- Network rules close all traffic first. Then they open these ways:

| From | To | Port |
| --- | --- | --- |
| pods | cluster DNS | 53 |
| shop, import, clean-up | MongoDB | 27017 |
| MongoDB exporter | MongoDB | 27017 |
| Jenkins VM, for the tunnel | shop | 3000 |
| HTTP check | shop | 3000 |
| Prometheus | shop | 9464 |

The shop cannot reach the internet. Google sign-in and PayPal would need one more rule.

## Argo CD applications

![GitOps](../images/gcp-gitops.svg)

| Application | Started by |
| --- | --- |
| `easyshop-platform`, `easyshop-database` | operator |
| `easyshop-migration`, `easyshop-app` | Jenkins after the second approval, or the operator |
| `monitoring-prometheus`, `monitoring-blackbox`, `monitoring-mongodb`, `monitoring-easyshop` | operator |

Argo CD reads the branch `feature/gcp-deployment` of the repository `EasyShop-Azure-Cloud-DevSecOps`. This repository
publishes the same revision. A push here changes nothing on the cluster.

## Commands

```bash
kubectl -n easyshop-gcp get pods,hpa,pvc
kubectl -n easyshop-gcp logs deployment/app --tail 50
kubectl -n argocd get applications
bash scripts/gcp/platform.sh sync easyshop-app   # changes the cluster to the state in Git
```

## Limits

One node and one database member: an update of the node stops the shop for some minutes. A second node needs TLS between the
shop and MongoDB first.
