# Google Cloud guide

How the platform is built and maintained. For daily commands and addresses see the [README](../../README.md).

| Part | Location |
| --- | --- |
| Project, services and state bucket | `infrastructure/terraform/gcp/bootstrap` |
| Network, cluster, Jenkins VM, registry, secrets, budget | `infrastructure/terraform/gcp/environments/dev` |
| Workloads | `deploy/gke` |
| Argo CD | `deploy/gitops/gcp` |
| Monitoring | `monitoring` |
| Pipeline | `Jenkinsfile.gcp`, `scripts/gcp/setup-jenkins.sh` |

## Design

- One zonal GKE cluster with one `e2-standard-4` node, and one `e2-standard-4` VM for Jenkins and SonarQube, in `europe-west1-b`.
- No machine has a public address. Outgoing traffic uses Cloud NAT, SSH uses Identity-Aware Proxy, and the cluster API is
  reached through its DNS name with IAM.
- Argo CD synchronizes only when it is told to, so nothing changes without a decision. It still reports every difference.
- Jenkins may start the synchronization of the shop. It has no right to read secrets or to change the database.

## Build it from nothing

You need Cloud Shell, or `gcloud`, `kubectl`, `helm` and Terraform 1.8 or newer, and a billing account. The project id
`easyshop-gcp-261227` is taken: choose your own and replace it in `deploy/`, `monitoring/` and `scripts/gcp/`.

1. Create the project and the infrastructure. Terraform asks for the values. Save them in `terraform.tfvars`, which Git ignores.

   ```bash
   cd infrastructure/terraform/gcp/bootstrap && terraform init && terraform apply
   cd ../environments/dev && terraform init -backend-config="bucket=<project id>-tfstate" && terraform apply
   ```

2. Fill the secrets, and set up Jenkins on its VM.

   ```bash
   bash deploy/gke/create-secrets.sh <project id>
   gcloud compute scp --tunnel-through-iap --zone europe-west1-b scripts/gcp/setup-jenkins.sh easyshop-jenkins:
   gcloud compute ssh easyshop-jenkins --tunnel-through-iap --zone europe-west1-b --command 'sudo bash setup-jenkins.sh <project id> europe-west1'
   ```

3. Publish the hardened images with `scripts/gcp/publish-images.ps1` and the shop with the pipeline (`PUBLISH_IMAGE`).
   Compare the digests with `deploy/gke` and `deploy/gitops/gcp/argocd-values.yaml`.

4. Install Argo CD and register the applications.

   ```bash
   gcloud container clusters get-credentials easyshop --zone europe-west1-b --dns-endpoint
   helm repo add argo https://argoproj.github.io/argo-helm
   helm upgrade --install argocd argo/argo-cd -n argocd --create-namespace --version 10.20.14 -f deploy/gitops/gcp/argocd-values.yaml
   kubectl apply -f deploy/gitops/gcp/project.yaml -f deploy/gitops/gcp/applications.yaml -f deploy/gitops/gcp/jenkins-access.yaml
   bash scripts/gcp/platform.sh sync easyshop-platform easyshop-database
   ```

   On the first install, leave the three `serviceMonitor` settings off. Their type does not exist until step 6.

5. Start the database once, then load the catalogue and the shop.

   ```bash
   kubectl exec -n easyshop-gcp mongodb-0 -- mongosh --quiet --norc "mongodb://127.0.0.1:27017/?directConnection=true" /bootstrap/mongodb-init.js
   bash scripts/gcp/platform.sh sync easyshop-migration easyshop-app
   ```

6. Install the monitoring.

   ```bash
   bash scripts/gcp/create-monitoring-secrets.sh
   kubectl apply -f deploy/gitops/gcp/monitoring.yaml
   bash scripts/gcp/set-slack-webhook.sh   # Alertmanager does not start without it; it also installs Prometheus
   bash scripts/gcp/platform.sh sync
   kubectl -n monitoring rollout restart deployment/prom-operator   # first time only: it must see its new types
   ```

   Then run the `helm upgrade` of step 4 again with the `serviceMonitor` settings on.

## Backup and restore

```bash
bash scripts/gcp/backup.sh create   # snapshot of the running database
bash scripts/gcp/backup.sh list
bash scripts/gcp/backup.sh test     # restores the newest snapshot to a temporary disk and compares all documents
```

Tested on 27 December 2026: the restored copy had the same 516 products as the live database. Snapshots are made by hand
and stay until you delete them. To go back to a snapshot, stop the shop and the database, create the claim
`data-mongodb-0` from the snapshot and synchronize `easyshop-database`. This last step has not been rehearsed.

## Pause and resume

GKE has no stop command. `platform.sh pause` removes the node and stops the VM. The data, the cluster settings and the
registry stay, and only the disks and the registry are still charged.

## Tests done on the cluster, 27 December 2026

| Test | Result |
| --- | --- |
| Register, wrong password, sign in, cart, order, stock, cancel | 11 of 11 passed, test customer deleted |
| Database without login, with a wrong password, from an unlabelled pod | refused |
| MongoDB pod replaced | data kept |
| Change made by hand in the cluster | Argo CD reported it and restored the Git state |
| Shop switched off | EasyShopDown fired after about 80 seconds and cleared after the repair |
| Snapshot restored | same documents as the live database |

Not tested: browser suite on the cluster, load, real Google and PayPal accounts, the public load balancer.

## Going public later

`deploy/gke/public` holds an Ingress with a managed certificate. It needs a domain, a reserved address and the namespace
quota for the load balancer. Sign-in cookies need HTTPS, so do not publish the shop without a certificate. The login
limiter trusts the last `X-Forwarded-For` entry, and the load balancer is configured to set it. Test this first.
