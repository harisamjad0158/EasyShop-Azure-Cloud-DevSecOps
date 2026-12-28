# EasyShop: Cloud DevSecOps

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/) [![Node.js](https://img.shields.io/badge/Node.js-24-green?logo=node.js)](https://nodejs.org/) [![MongoDB](https://img.shields.io/badge/MongoDB-8.0-green?logo=mongodb)](https://www.mongodb.com/) [![Google Cloud](https://img.shields.io/badge/Google_Cloud-deployed-4285F4?logo=googlecloud&logoColor=white)](docs/gcp/README.md) [![MIT](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

<img width="239" height="162" alt="EasyShop logo" src="https://github.com/user-attachments/assets/90645bf6-21bc-476e-a680-0ba35f815b26" />
<img width="180" height="196" alt="EasyShop emblem" src="https://github.com/user-attachments/assets/4d210f22-f690-4e58-88d0-623119fdcb18" />

EasyShop is an online store with 516 products in nine departments, customer accounts, carts and orders. This repository
holds the shop and everything that runs it: infrastructure as code, a Jenkins pipeline with quality and security gates,
GitOps deployment to Kubernetes, monitoring and backups. It runs on your own computer with Docker, and on Google Cloud.

![EasyShop storefront](docs/images/home-light.png)

**Contents:** [Architecture](#architecture) · [Status](#status) · [Run locally](#run-locally) · [Run on Google Cloud](#run-on-google-cloud) · [Addresses and ports](#addresses-and-ports) · [Pipeline](#pipeline) · [Monitoring](#monitoring) · [Slack](#slack-integration-and-automated-notifications) · [Repository layout](#repository-layout) · [Storefront](#storefront) · [Tests](#tests) · [Security](#security) · [Cost](#cost) · [Troubleshooting](#troubleshooting)

## Architecture

![EasyShop on Google Cloud](docs/images/gcp-architecture.svg)

1. The developer pushes code and manifests to GitHub.
2. Jenkins, on a private VM, takes the branch and builds the images.
3. The tests, the SonarQube quality gate, the secret scan and the image scan must pass before anything is published.
4. After the first approval, Jenkins pushes the images to Artifact Registry. After the second, it asks Argo CD to deploy.
5. The deployment request carries the exact digest of the approved image.
6. Argo CD reads the manifests from Git, applies them and shows every difference between Git and the cluster.
7. The cluster pulls the images by digest, so the tested image is the one that runs.
8. Passwords and keys come from Secret Manager as files. They are never in Git or in an image.
9. Prometheus checks the shop, MongoDB, the cluster, Argo CD and Jenkins. Grafana shows the results.
10. Snapshots of the MongoDB disk are the backup. A script restores one and compares it with the live data.
11. You open the shop and all portals through a tunnel. Google checks your login and your permission first.
12. Jenkins sends the result of each run to Alertmanager.
13. Alertmanager sends alerts and results to Slack.

## Status

| Area | State |
| --- | --- |
| Shop on Docker | Works |
| Google Cloud infrastructure with Terraform | Deployed: private network, GKE, Jenkins VM, registry, secrets, budget alert |
| Jenkins pipeline with SonarQube, Gitleaks, Trivy and SBOM | Works, including both approvals |
| Argo CD, MongoDB and shop on GKE | Deployed and tested |
| Prometheus, Grafana, Alertmanager, Slack | Deployed; the shop-down alert and test messages were seen in Slack |
| Autoscaling | Two to three shop pods, tested under load. More needs a second node |
| Backup and restore | Daily snapshots, kept for seven days; restore tested |
| Public address with HTTPS | Not deployed on purpose. The manifests in `deploy/gke/public` need a domain |
| Google sign-in and PayPal | Built in, but never tested with real credentials |
| Azure | `Jenkinsfile` publishes to Azure Container Registry. An Azure deployment is not part of this branch |

## Run locally

You need Git, Node.js 24 and Docker Desktop with Linux containers.

```powershell
git clone https://github.com/harisamjad0158/EasyShop-GCP-Cloud-DevSecOps.git
cd EasyShop-GCP-Cloud-DevSecOps
npm ci
npm run setup
docker compose up -d --build --wait
Start-Process http://127.0.0.1:3300
```

`npm run setup` writes random secrets to `.env.local`. Never commit that file. The catalogue loads by itself.

| Command | Effect |
| --- | --- |
| `docker compose ps` | Shows the containers |
| `docker compose logs -f app` | Follows the log of the shop |
| `docker compose down` | Stops the shop and keeps the data. Adding `-v` deletes the database |
| `npm run dev` | Development server on port 3300. Stop the container first |

Optional: [Google sign-in](docs/google-oauth.md) and [PayPal](docs/paypal.md).

## Run on Google Cloud

The platform already exists. For daily use, open [Cloud Shell](https://shell.cloud.google.com/?project=easyshop-gcp-261227&show=terminal)
with the project's Google account:

```bash
git clone https://github.com/harisamjad0158/EasyShop-GCP-Cloud-DevSecOps.git  # first time only
cd EasyShop-GCP-Cloud-DevSecOps

bash scripts/gcp/platform.sh resume      # starts both machines, about five minutes
bash scripts/gcp/platform.sh passwords   # saves the portal passwords in your home directory
bash scripts/gcp/platform.sh open        # opens all tunnels, keep it running
bash scripts/gcp/platform.sh status      # in a second tab: machines, applications, pods
bash scripts/gcp/platform.sh pause       # stops both machines, keeps all data
```

Argo CD and Jenkins deploy from the branch `feature/gcp-deployment` of the repository EasyShop-Azure-Cloud-DevSecOps, which holds
the same files.

In Cloud Shell, open a portal with **Web preview > Change port** and a port from the table below. On your own computer
with `gcloud` and `kubectl`, use the 127.0.0.1 addresses.

To build a new platform from nothing, follow the [Google Cloud guide](docs/gcp/README.md).

## Addresses and ports

Nothing has a public IP address. The addresses work while `platform.sh open` is running.

| Portal | Address | Login | Runs on |
| --- | --- | --- | --- |
| EasyShop on Google Cloud | http://127.0.0.1:3400 | your shop account | GKE, `svc/app` port 3000 |
| Jenkins | http://127.0.0.1:8080 | `admin`, `~/jenkins-password` | Jenkins VM |
| SonarQube | http://127.0.0.1:9000 | `admin`, `~/sonarqube-password` | Jenkins VM |
| Argo CD | https://127.0.0.1:8443, in Cloud Shell port 8081 | `admin`, `~/argocd-password` | GKE, `svc/argocd-server` |
| Grafana | http://127.0.0.1:3000 | none to read; `admin`, `~/grafana-password` to edit | GKE, `svc/grafana` |
| Prometheus | http://127.0.0.1:9090 | none | GKE, `svc/prom-prometheus` |
| Alertmanager | http://127.0.0.1:9093 | none | GKE, `svc/prom-alertmanager` |
| EasyShop on Docker | http://127.0.0.1:3300 | your shop account | your computer |

| Internal network | Range |
| --- | --- |
| Machines | 10.20.0.0/24 |
| Pods | 10.24.0.0/16 |
| Services | 10.28.0.0/20 |

MongoDB (27017) accepts only the shop, the catalogue import and its exporter. Port 9101 on the Jenkins VM serves metrics
to the pod range only.

## Pipeline

![Pipeline](docs/images/gcp-pipeline.svg)

[`Jenkinsfile.gcp`](Jenkinsfile.gcp) runs in the job **EasyShop-GCP-CI**. Without `PUBLISH_IMAGE` it stops after the checks.

| Step | Fails when |
| --- | --- |
| Secret scan (Gitleaks) | any secret is found in the files or the history |
| Build, unit tests, live tests | a build or a test fails |
| SonarQube quality gate | reliability, security or review rating is below A, or coverage is under 60 % |
| Trivy and SBOM | the image, the packages or the manifests have a HIGH or CRITICAL finding, with or without a fix |
| Publication approval | nobody approves |
| Push by digest, manifest check | the registry digest differs from the tested image |
| Deployment approval, Argo CD, verification | nobody approves, the sync fails or the shop does not answer |

Start it in Jenkins with **Build with Parameters**. SonarQube shows the result as project `easyshop-azure-cloud`.

## Monitoring

![Grafana dashboard](docs/images/gcp-grafana.png)

The **EasyShop** dashboard is Grafana's start page. It is a file in Git:
[`monitoring/easyshop/dashboard.json`](monitoring/easyshop/dashboard.json).

| Alert | Fires when |
| --- | --- |
| EasyShopRunning | good news: the shop and its database answer |
| EasyShopDown | the shop or its database does not answer for one minute |
| EasyShopSlow | a page needs more than two seconds for five minutes |
| EasyShopErrors | more than 5 % of the requests end with a server error for five minutes |
| MongoDBDown | the exporter cannot reach MongoDB for two minutes |
| ArgoCDOutOfSync | the cluster differs from Git for 15 minutes |
| ArgoCDDegraded, ArgoCDSyncFailed | an application is not healthy, or its deployment failed |
| JenkinsDown | Jenkins does not answer |

Slack says "EasyShop is working" after a start, after a repair and once a day, and "EasyShop is paused" before a pause.
All alerts appear in Grafana and Alertmanager. The shop pods count their requests, errors and response times, and a check
inside the cluster opens the home page every 30 seconds.

## Slack integration and automated notifications

Alertmanager sends alerts and pipeline results to the private channel #easyshop-alerts. It is the only part that knows the
Slack address.

| Source | Messages | State |
| --- | --- | --- |
| EasyShop | down, slow, server errors, solved, daily "is working" | down, solved and "is working" verified with real events |
| MongoDB | database cannot be reached | rule checked, never fired |
| Argo CD | cluster differs from Git, not healthy, deployment failed | difference and solved verified with a real event, the others never fired |
| Jenkins | one result for each run, with unit tests, SonarQube, Trivy and Gitleaks | verified with marked tests, waits for the next real run |
| Kubernetes | crashing pods, failed jobs, full disks | active, not tested one by one |

Each message shows the project, environment, source, severity and time. Pipeline messages add the build and the commit.
Repeated alerts give one message, and every solved problem is reported.

| Pipeline | Warning and critical | Solved |
| --- | --- | --- |
| ![Pipeline messages](docs/images/slack-pipeline.png) | ![Warning and critical](docs/images/slack-alerts.png) | ![Solved](docs/images/slack-solved.png) |

Send marked test messages with `bash scripts/gcp/test-slack.sh`. It does not touch the shop. Setup, routes, test results,
security and troubleshooting: [Slack guide](docs/gcp/slack.md).

## Repository layout

```text
src/, public/, .db/        the shop, its images and the original catalogue
tests/                     unit, live API and browser tests
Dockerfile, compose*.yaml  images, local runtime and isolated test copy
Jenkinsfile.gcp            pipeline for Google Cloud
Jenkinsfile                pipeline for Azure Container Registry
infrastructure/
  terraform/gcp/           bootstrap (state, services) and environments/dev (everything else)
  sonarqube/               SonarQube for the pipeline
deploy/
  gke/                     platform, database, migration, app; public is prepared, not deployed
  gitops/gcp/              Argo CD settings, projects and applications
monitoring/                Prometheus, exporters, alerts and the Grafana dashboard
scripts/                   setup and checks for the shop
  gcp/                     platform.sh, backup.sh, Jenkins setup, image upload
docs/                      guides and images
legacy/                    unused AWS files of the upstream project
```

## Storefront

| Dark theme | Department navigation |
| --- | --- |
| ![Dark homepage](docs/images/home-dark.png) | ![Mega menu](docs/images/mega-menu.png) |
| ![Catalogue](docs/images/product-listing.png) | ![Product details](docs/images/product-detail.png) |
| ![Cart](docs/images/cart.png) | ![Checkout](docs/images/checkout.png) |
| ![COD confirmation](docs/images/cod-confirmation.png) | ![Orders](docs/images/order-history.png) |
| ![Sign in](docs/images/sign-in.png) | ![Registration](docs/images/sign-up.png) |
| ![PayPal mock checkout](docs/images/paypal-mock-checkout.png) | ![Mock approval](docs/images/paypal-mock-approval.png) |

<p><img src="docs/images/mobile-home.png" width="30%" alt="Mobile home"> <img src="docs/images/mobile-listing.png" width="30%" alt="Mobile catalogue"> <img src="docs/images/mobile-cart.png" width="30%" alt="Mobile cart"></p>

Prices, totals and stock are always checked on the server. Guest carts merge at login. Cash on delivery stays unpaid until
collection. Shipping and tax are fixed demo amounts of $10 each.

## Tests

```bash
npm run lint
npm run typecheck
npm test            # unit tests
npm run test:live   # API and browser tests on an isolated copy, port 3301
```

| Check | Result | Where |
| --- | --- | --- |
| Unit tests | 928 passed | Jenkins on Google Cloud, 27 December 2026 |
| Live API tests | 39 passed | Jenkins on Google Cloud, 27 December 2026 |
| SonarQube | gate passed, 61.1 % coverage, 0 bugs, 0 vulnerabilities | Jenkins on Google Cloud, 27 December 2026 |
| Gitleaks and Trivy | 0 secrets, 0 HIGH, 0 CRITICAL | Jenkins on Google Cloud, 27 December 2026 |
| Register, sign in, cart, order, cancel | 11 of 11 passed | GKE, 27 December 2026 |
| 150 users at once | 9,795 requests, 0 failed, about 54 a second | GKE, 27 December 2026 |
| Browser and accessibility tests | 83 passed | isolated copy with its own database, 28 December 2026 |

More in the [test report](docs/gcp/testing.md).

## Security

- No public addresses. SSH goes through Identity-Aware Proxy, the cluster API needs Google login and IAM.
- Each service account can read only its own secrets. Jenkins can deploy the shop, but cannot read secrets or touch the database.
- Containers run without root and with a read-only file system. Network rules close everything that is not needed.
- Images are hardened, scanned and pinned by digest.

Details and open findings: [security report](docs/gcp/security.md), [web and API security](docs/gcp/web-security.md),
[data protection](docs/gcp/data-protection.md).

Known limits: one node and one MongoDB member, so an outage of the node stops the shop. Login throttling counts per pod.
Unpaid PayPal orders hold stock until they are cancelled. 13 grocery products have no image. Use invented
data only: the legal details of an operator are missing.

## Cost

About €0.27 an hour while both machines run: about €213 a month without a break, or €63 for 176 hours. Paused, the disks
and the registry cost about €0.30 a day. These are list prices without VAT, with the GKE credit for one zonal cluster.
A budget alert is set at €100.

From Windows, `powershell -ExecutionPolicy Bypass -File scripts\gcp\platform.ps1 pause` (or `resume`, `status`) does the same as
`platform.sh`.

## Troubleshooting

| Problem | Solution |
| --- | --- |
| A portal does not open | Keep `platform.sh open` running. After `resume`, wait until `platform.sh status` shows all pods as Running |
| Sign-in or an order fails with "Invalid request origin" | The shop does not know the address of your Cloud Shell. Run `bash scripts/gcp/platform.sh address` once |
| "Couldn't connect to a server on port ..." in Cloud Shell | The tunnel is closed. Start `platform.sh open` again |
| Argo CD shows OutOfSync | The cluster differs from Git. `bash scripts/gcp/platform.sh sync easyshop-app` restores the Git state |
| Shop does not start with Docker | `docker compose logs --tail 100 mongodb-init migration app` |
| Port 3300 is in use | `Get-NetTCPConnection -LocalPort 3300 -State Listen` |

## Credits and license

Based on [TWS E-Commerce App](https://github.com/LondheShubham153/tws-e-commerce-app). The original contributor history
and the MIT license are kept. See [LICENSE](LICENSE).
