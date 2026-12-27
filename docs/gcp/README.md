# EasyShop on Google Cloud

Status: **infrastructure and Jenkins are running; the shop is not deployed yet**. The Azure configuration is unchanged.

| Part | Location | State |
| --- | --- | --- |
| Infrastructure | `infrastructure/terraform/gcp` | Applied: project `easyshop-gcp-261227` |
| Workloads | `deploy/gke` | Rendered and scanned. The load balancer settings were added later and are not |
| GitOps | `deploy/gitops/gcp` | Written. Not rendered or applied |
| Pipeline | `Jenkinsfile.gcp`, `scripts/gcp/setup-jenkins.sh` | Runs on the Jenkins VM. All stages up to publication passed |

## Design

- One zonal GKE cluster in `europe-west1` with one `e2-standard-4` node, and one `e2-standard-4` VM for Jenkins.
- No machine has a public address. SSH goes through Identity-Aware Proxy, the cluster API through its DNS name and IAM.
- Only the shop is public. Sign-in needs HTTPS and therefore a domain.
- The load balancer sets `X-Forwarded-For` to the visitor's address, because the login limiter trusts the last
  entry. Test this after deployment.

## Cost

About EUR 230 a month when always on, about EUR 80 with both machines on for 176 hours. List prices without VAT and
traffic, and with the GKE credit for one zonal cluster. Without that credit, always on is about EUR 296.

## Order

1. `terraform apply` in `bootstrap`, then in `environments/dev`.
2. `bash deploy/gke/create-secrets.sh <project id>`
3. Publish the four verified images. Compare each registry digest with `deploy/gke` and `argocd-values.yaml`.
4. Replace `PROJECT_ID` and `PUBLIC_HOST`, and set `APP_URL` in `deploy/gke/app/app.yaml`.
5. Install Argo CD, apply `deploy/gitops/gcp`, and synchronise `platform` and `database`.
6. Start the replica set and create the users, once:

   ```bash
   kubectl exec -n easyshop-gcp mongodb-0 -- mongosh --quiet --norc "mongodb://127.0.0.1:27017/?directConnection=true" /bootstrap/mongodb-init.js
   ```

7. Synchronise `migration`, `app` and `public`.

## Pause and resume (not tested yet)

GKE has no stop command. With no nodes, the cluster and its data stay. Disks, load balancer, addresses, registry and
secrets are still charged.

```powershell
gcloud compute instances stop easyshop-jenkins --zone europe-west1-b
gcloud container clusters resize easyshop --node-pool main --num-nodes 0 --zone europe-west1-b --quiet

gcloud container clusters resize easyshop --node-pool main --num-nodes 1 --zone europe-west1-b --quiet
gcloud compute instances start easyshop-jenkins --zone europe-west1-b
```
