<p align="center"><img width="110" alt="EasyShop logo" src="public/logo.svg" /></p>

<h1 align="center">EasyShop — End-to-End GCP Cloud DevSecOps Platform</h1>

<p align="center"><b>Cloud-Native E-Commerce | Infrastructure as Code | CI/CD | GitOps | Security Automation | Observability</b></p>

<p align="center">
<img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-0f2a47?style=flat-square&logo=nextdotjs">
<img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-0f2a47?style=flat-square&logo=nodedotjs">
<img alt="MongoDB 8.0" src="https://img.shields.io/badge/MongoDB-8.0-0f2a47?style=flat-square&logo=mongodb">
<img alt="Google Cloud" src="https://img.shields.io/badge/Google_Cloud-GKE-0f2a47?style=flat-square&logo=googlecloud">
<img alt="Terraform 1.17" src="https://img.shields.io/badge/Terraform-1.17-0f2a47?style=flat-square&logo=terraform">
<br>
<img alt="Jenkins" src="https://img.shields.io/badge/CI%2FCD-Jenkins-0d9488?style=flat-square&logo=jenkins&logoColor=white">
<img alt="Argo CD" src="https://img.shields.io/badge/GitOps-Argo_CD-0d9488?style=flat-square&logo=argo&logoColor=white">
<img alt="Trivy, Gitleaks, SonarQube" src="https://img.shields.io/badge/Security-Trivy_%7C_Gitleaks_%7C_SonarQube-0d9488?style=flat-square">
<img alt="Prometheus and Grafana" src="https://img.shields.io/badge/Observability-Prometheus_%7C_Grafana-0d9488?style=flat-square&logo=prometheus&logoColor=white">
<a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/License-MIT-64748b?style=flat-square"></a>
</p>

EasyShop is an online shop with 516 products in nine departments. The shop is the workload. The subject of this repository is the way from a commit to a tested, scanned, approved and monitored release on a private Google Cloud platform.

| Release information | State on 28 December 2026 |
| --- | --- |
| Deployed revision | [`b89fedb`](https://github.com/harisamjad0158/EasyShop-GCP-Cloud-DevSecOps/commit/b89fedb9a93e59205e4d073977d70782db1ae2a9), 27 December 2026, 22:16 UTC |
| Last pipeline run | number 12 at `c05f9ea`, all checks passed, publication not requested |
| Waiting for release | privacy functions and the daily data clean-up, tested but not deployed |

![EasyShop storefront](docs/images/home-light.png)

**Contents:** [Overview](#overview) · [Engineering achievements](#engineering-achievements) · [Architecture](#architecture) · [Technology stack](#technology-stack) · [Status](#status) · [Run locally](#run-locally) · [Run on Google Cloud](#run-on-google-cloud) · [Google Cloud infrastructure](#google-cloud-infrastructure) · [Infrastructure as Code](#infrastructure-as-code) · [Kubernetes](#kubernetes) · [Addresses and ports](#addresses-and-ports) · [Pipeline](#pipeline) · [Database and recovery](#database-and-recovery) · [Monitoring](#monitoring) · [Slack](#slack-integration-and-automated-notifications) · [Repository layout](#repository-layout) · [Storefront](#storefront) · [Tests](#tests) · [Security](#security) · [Privacy](#privacy-and-data-protection) · [Cost](#cost) · [Troubleshooting](#troubleshooting) · [Limitations](#limitations)

## Overview

**Problem.** Manual releases make it hard to say which code is running, who approved it and whether it was scanned. This project answers these questions for each release: one commit, one tested image, one digest, two approvals.

| Topic | Solution |
| --- | --- |
| Cloud platform | A private network, one GKE cluster and one Jenkins VM, all created with Terraform. No machine has a public address |
| Delivery | Jenkins builds and tests. A person approves the publication and the deployment. Argo CD brings the approved digest to GKE |
| Security | Scans for secrets, code and packages stop the pipeline. Google login and IAM protect each way in. Passwords stay in Secret Manager |
| Observability | Prometheus and Grafana show the shop, the database, the cluster and the pipeline. Alertmanager reports to Slack |
| Data | MongoDB on a separate disk, daily snapshots and a script that proves a restore |

The practices are production-oriented. The platform itself is a demonstration: one node, one database member and no public address. [Limitations](#limitations) lists the gaps to a production system.

## Engineering achievements

Each row names its own source revision. Do not add the results of different rows.

| Area | Result | Date and environment | Commit |
| --- | --- | --- | --- |
| Unit tests | 928 passed, 0 failed | 27 December 2026, Jenkins run 12 | `c05f9ea` |
| Unit tests with the privacy functions | 952 passed, not yet run by Jenkins | 28 December 2026, isolated workspace | `8b19488` |
| Live API tests | 39 passed, repeated on 28 December | 27 December 2026, Jenkins | `c05f9ea` |
| Browser and accessibility tests | 83 passed | 28 December 2026, isolated copy | `8b19488` |
| Code quality | SonarQube gate passed, 61.1 % coverage | 27 December 2026, Jenkins run 7 | not recorded |
| Load | 150 users at once, 9,795 requests, 0 failed, about 54 requests a second | 27 December 2026, GKE, three pods | not recorded |
| Scaling | two to three pods under load | 27 December 2026, GKE | not recorded |
| Release control | both approvals used in run 4; run 8 was stopped by the quality gate on purpose | 27 December 2026, Jenkins | not recorded |
| Secret scan | 0 secrets in the full Git history | 28 December 2026 | each push |
| Vulnerability scan | 0 HIGH and 0 CRITICAL in the image, packages and Kubernetes manifests. The Terraform scan has [two reviewed findings](#security) | 27 December 2026, Jenkins | `c05f9ea` |
| Backup | snapshot restored to a temporary disk, same document counts as the live database | 27 December 2026, GKE | not recorded |
| Alerting | shop down and solved arrived in Slack | 27 December 2026, GKE | not recorded |

The first test with three pods and 150 users failed for 87 of 7,169 requests, because Kubernetes restarted a busy pod. The health check now waits longer, and the repeated test had no failure. Details: [test report](docs/gcp/testing.md).

## Architecture

<p align="center"><img src="docs/images/architecture-animated.gif" width="760" alt="Nine logical workflows of EasyShop, from provisioning to backup, with moving dots on the connections" /></p>

The picture shows logical workflows, not network routes. [Static version](docs/images/architecture-sketchnote.svg) · [animated HTML, download and open it](docs/architecture/architecture-animated.html)

![EasyShop on Google Cloud](docs/images/gcp-architecture.svg)

The numbers belong to the diagram above:

1. The developer pushes code and manifests to GitHub.
2. Jenkins, on a private VM, takes the branch and builds the images.
3. The tests, the SonarQube quality gate, the secret scan and the image scan must pass before anything is published.
4. After the first approval, Jenkins pushes the image to Artifact Registry and reads its digest back.
5. After the second approval, Jenkins asks Argo CD to deploy exactly this digest.
6. Argo CD reads the manifests from GitHub and applies them.
7. The cluster pulls the image by digest.
8. Passwords and keys come from Secret Manager as files. They are never in Git or in an image.
9. Prometheus checks the shop, MongoDB, the cluster, Argo CD and Jenkins. Grafana queries Prometheus.
10. Snapshots of the MongoDB disk are the backup.
11. You open the shop and all portals through a tunnel. Google checks your login and your permission first.
12. Jenkins sends the result of each run to Alertmanager.
13. Alertmanager sends alerts and results to Slack.

| Detailed diagram | Shows |
| --- | --- |
| [Infrastructure](docs/images/gcp-infrastructure.svg) | Terraform roots and resources |
| [Network and security](docs/images/gcp-network.svg) | allowed connections, ports and trust zones |
| [Service access](docs/images/gcp-access.svg) | the two ways in and the local ports |
| [Pipeline](docs/images/gcp-pipeline.svg) | gates and approvals |
| [GitOps](docs/images/gcp-gitops.svg) | from a manifest to the cluster |
| [Kubernetes](docs/images/gcp-kubernetes.svg) | namespaces and workloads |
| [Application and data](docs/images/gcp-data-flow.svg) | requests, server checks and collections |
| [Monitoring](docs/images/gcp-monitoring.svg) | metrics, alerts and messages |
| [Backup and recovery](docs/images/gcp-backup.svg) | tested and untested ways back |

All diagrams are pages of one [Draw.io file](docs/architecture/easyshop-gcp.drawio). A dashed line means: not deployed or not tested. After a change, [`build.py`](docs/architecture/build.py) builds them again.

## Technology stack

Versions come from lock files, manifests and the running platform on 28 December 2026.

| Layer | Technology | Version | Purpose | Integration | State |
| --- | --- | --- | --- | --- | --- |
| Application | Next.js, React | 16.5.3, 19.3.1 | pages and API | one image for shop, import and clean-up | deployed |
| Application | Node.js, TypeScript | 24.24.0, 5.9.3 | runtime and types | build and runtime | deployed |
| Application | Tailwind CSS, Redux Toolkit, Zod | 3.4.19, 2.16.0, 4.6.7 | layout, client state, input checks | part of the shop | deployed |
| Database | MongoDB, Mongoose | 8.0.40, 9.13.6 | accounts, products, carts, orders | replica set with one member | deployed |
| Infrastructure | Terraform, Google provider | 1.17.2, 7.46.2 | all Google Cloud resources | state in Cloud Storage | deployed |
| Compute | GKE, Compute Engine | 1.36.6, Ubuntu 24.04 | cluster and Jenkins VM | private network | deployed |
| Access | IAM, Identity-Aware Proxy | managed service | login and tunnels | one operator | deployed |
| Secrets | Secret Manager | managed service | passwords and keys | files through Workload Identity | deployed |
| Containers | Docker, Artifact Registry | 29.1.3, managed service | build and store images | pinned by digest | deployed |
| CI | Jenkins | 2.580.3 | pipeline with approvals | short-lived token, no key file | deployed |
| Quality | SonarQube, Vitest, Playwright | 26.12, 5.1.2, 1.66.1 | gate, unit and browser tests | gate stops the pipeline | in use |
| Security | Gitleaks, Trivy | 8.30.1, 0.77.0 | secrets, packages, manifests, SBOM | findings stop the pipeline | in use |
| GitOps | Argo CD | 3.6.7 | keeps the cluster equal to Git | eight applications, manual sync | deployed |
| Monitoring | Prometheus, Alertmanager, Grafana | 3.17.0, 0.35.1, 13.4.1 | metrics, alerts, dashboard | rebuilt images without HIGH findings | deployed |
| Notification | Slack | managed service | alerts and pipeline results | webhook known to Alertmanager only | in use |

## Status

| Area | State on 28 December 2026 |
| --- | --- |
| Shop with Docker on a local computer | works |
| Google Cloud infrastructure, Argo CD, MongoDB, shop, monitoring | deployed and tested |
| Pipeline with all gates and both approvals | tested |
| Privacy functions and daily data clean-up | tested in an isolated copy, waiting for the next release |
| Pipeline messages in Slack | tested with marked messages, waiting for the next run |
| Public address with HTTPS | prepared, not deployed on purpose. It needs a domain |
| Google sign-in and PayPal | built in and tested with local stand-ins, never with real accounts |
| Azure | `Jenkinsfile` publishes to Azure Container Registry. An Azure deployment is not part of this branch |

## Run locally

Prerequisites: Git, Node.js 24 and Docker Desktop with Linux containers.

```powershell
git clone https://github.com/harisamjad0158/EasyShop-GCP-Cloud-DevSecOps.git
cd EasyShop-GCP-Cloud-DevSecOps
npm ci
npm run setup
docker compose up -d --build --wait
Start-Process http://127.0.0.1:3300
```

Setup generates random secrets in `.env.local`. Do not commit this file. The catalogue loads automatically.

| Command | Purpose |
| --- | --- |
| `docker compose ps` | Inspect containers |
| `docker compose logs -f app` | Follow application logs |
| `docker compose down` | Stop containers and retain data |
| `npm run dev` | Development server on port 3300; stop the app container first |

**Warning:** `docker compose down -v` deletes Compose volumes and can delete database data.

Optional integrations: [Google sign-in](docs/google-oauth.md) and [PayPal](docs/paypal.md).

## Run on Google Cloud

Running machines cost money, see [Cost](#cost). Open [Cloud Shell](https://shell.cloud.google.com/) and select the intended project.

```bash
git clone https://github.com/harisamjad0158/EasyShop-GCP-Cloud-DevSecOps.git # first use only
cd EasyShop-GCP-Cloud-DevSecOps
gcloud config get-value project
bash scripts/gcp/platform.sh resume
bash scripts/gcp/platform.sh status
```

After the platform is ready, use the following commands as needed:

```bash
bash scripts/gcp/platform.sh passwords # authorized operator only
bash scripts/gcp/platform.sh open      # keep running in a separate terminal
```

`passwords` writes the logins to private files in your home folder. In Cloud Shell, open the portals with **Web preview > Change port**.

Two repositories hold the same revision. Jenkins and Argo CD read the branch `feature/gcp-deployment` of [EasyShop-Azure-Cloud-DevSecOps](https://github.com/harisamjad0158/EasyShop-Azure-Cloud-DevSecOps). This repository is the published copy: a push here deploys nothing.

For a new environment, see the [Google Cloud provisioning guide](docs/gcp/README.md).

## Google Cloud infrastructure

![Infrastructure as code](docs/images/gcp-infrastructure.svg)

| Resource | Responsibility | Access restriction | Cost |
| --- | --- | --- | --- |
| VPC, one subnet | private network with ranges for pods and services | no default network | none |
| Three firewall rules | SSH from Identity-Aware Proxy, metrics for Prometheus, portals for the tunnel | everything else is refused | none |
| Cloud NAT | outgoing traffic | no way in | hour and traffic |
| GKE cluster, one node | shop, database, Argo CD, monitoring | private nodes, IP endpoint off, IAM on the DNS name | the node; one zonal cluster is free |
| Compute Engine VM | Jenkins and SonarQube | OS Login, no public address, deletion protection | the machine and 60 GB |
| Service accounts | one for the nodes, one for Jenkins | Jenkins may view the cluster, write logs and push images | none |
| Identity-Aware Proxy | tunnel to the VM | one operator | none |
| Artifact Registry | images | tags cannot be changed | storage |
| Secret Manager | five secrets | each workload reads only its own | small |
| Persistent disks | database 10 GB, Prometheus 10 GB, node, VM | encrypted by Google | also while paused |
| Snapshot schedule | daily copy of the database disk, seven days | encrypted by Google | storage |
| Cloud Storage bucket | Terraform state with older versions | public access blocked | small |
| Budget alert | mail at 25, 50, 75 and 100 % | does not stop spending | none |

Terraform creates all of them except the two data disks, which GKE creates for the claims. All are active. The exact identifiers of the live platform belong in private notes, not in this file.

## Infrastructure as Code

| Root | Content | State |
| --- | --- | --- |
| [`bootstrap`](infrastructure/terraform/gcp/bootstrap) | project, 13 Google APIs, state bucket. Runs once | local file, private |
| [`environments/dev`](infrastructure/terraform/gcp/environments/dev) | network, cluster, VM, registry, secrets, backup, budget | Cloud Storage with locking and versions |

These commands change nothing:

```bash
cd infrastructure/terraform/gcp/environments/dev
terraform init -backend-config="bucket=<project id>-tfstate"
terraform fmt -check && terraform validate
terraform plan -detailed-exitcode   # 0: no drift, 2: differences
```

On 28 December 2026 the plan showed no drift. Only a person runs `terraform apply`, after reading the plan. The database disk, the VM, the cluster, the secrets and the registry are protected against deletion. Variables, dependencies, first setup and shutdown: [Terraform guide](docs/gcp/terraform.md).

## Kubernetes

![Kubernetes workloads](docs/images/gcp-kubernetes.svg)

| Topic | Configuration |
| --- | --- |
| Namespaces | `easyshop-gcp` for the shop and MongoDB, `argocd`, `monitoring` |
| Shop | Deployment with two pods, a third one under load, at least one during maintenance |
| Database | StatefulSet with one member. Its disk survives the deletion of the pod and of the claim |
| Jobs | catalogue import at each deployment. The daily clean-up of personal data waits for the next release |
| Security | Pod Security `restricted`, no root, read-only file system, no API token in the pods, traffic closed by default |
| Limits | quota of eight pods, no load balancer, no node port |

<img width="900" alt="Argo CD shows the shop as healthy and waiting for the next release" src="https://github.com/user-attachments/assets/8de0903c-e264-4067-9175-1b6ebd48f0f4" />

Argo CD on 28 December 2026: the shop is healthy. `OutOfSync` means that a newer revision in Git waits for its approval.

Resources, probes, storage, network rules and commands: [Kubernetes guide](docs/gcp/kubernetes.md).

## Addresses and ports

![Service access](docs/images/gcp-access.svg)

The platform has no public address. These addresses work while `platform.sh open` is running.

| Service | Local address | Access |
| --- | --- | --- |
| EasyShop GKE | http://127.0.0.1:3400 | Shop account; `svc/app:3000` |
| Jenkins | http://127.0.0.1:8080 | Authorized admin; private VM |
| SonarQube | http://127.0.0.1:9000 | Authorized admin; private VM |
| Argo CD | https://127.0.0.1:8443 | Authorized admin; Cloud Shell preview port 8081 |
| Grafana | http://127.0.0.1:3000 | Readable without login; admin to edit |
| Prometheus | http://127.0.0.1:9090 | Private tunnel |
| Alertmanager | http://127.0.0.1:9093 | Private tunnel |
| EasyShop Docker | http://127.0.0.1:3300 | Shop account |

Inside the network, MongoDB uses port 27017, the shop metrics 9464 and the Jenkins metrics 9101. Prometheus and Alertmanager have no login, so keep them behind the tunnel.

## Pipeline

![Pipeline](docs/images/gcp-pipeline.svg)

The Jenkins job `EasyShop-GCP-CI` uses [`Jenkinsfile.gcp`](Jenkinsfile.gcp). Start it with **Build with Parameters**. Without `PUBLISH_IMAGE` it ends after the checks.

| Gate | The run continues only if |
| --- | --- |
| Gitleaks | the full Git history contains no secret |
| Build and tests | build, lint, types, unit tests and live API tests pass |
| SonarQube | reliability, security and review have rating A, and coverage is at least 60 % |
| Trivy | image, packages and manifests have no HIGH or CRITICAL finding. An SBOM is stored |
| Approval 1 | a person approves the publication |
| Digest | the registry returns a valid digest for the pushed image |
| Approval 2 | a person approves the deployment |
| Verification | Argo CD reports success, and each shop pod is ready and runs the published digest |

<img width="900" alt="Jenkins run 12 with all checks passed" src="https://github.com/user-attachments/assets/1883a445-e3b0-4612-91dd-83dc26250aab" />

Run 12 took 4 minutes and 41 seconds. It ended after the checks, because nobody asked for a publication. Jenkins keeps the reports of the last 15 runs: commit, tests, scans, SBOM, digest and deployed pods.

## Database and recovery

![Backup and recovery](docs/images/gcp-backup.svg)

MongoDB keeps users, products, carts and orders. The server calculates prices and totals, and one transaction covers the order and the stock. The [data flow diagram](docs/images/gcp-data-flow.svg) shows the path of a request. The browser never reaches MongoDB.

| Topic | State |
| --- | --- |
| Backup | Google takes a snapshot each day at 02:00 UTC and keeps it for seven days |
| Restore test | `bash scripts/gcp/backup.sh test` starts a copy from a manual snapshot and compares the number of documents. Passed on 27 December 2026 |
| Not rehearsed | replacing the live disk with a snapshot |
| Not measured | recovery time |
| Possible loss | up to one day of changes, if only the daily snapshot exists |

## Monitoring

![Monitoring](docs/images/gcp-monitoring.svg)

![Grafana dashboard](docs/images/gcp-grafana.png)

The EasyShop Grafana dashboard is version-controlled in [`monitoring/easyshop/dashboard.json`](monitoring/easyshop/dashboard.json). Prometheus monitors the shop, MongoDB, cluster, Argo CD and Jenkins. Shop pods expose request counts, errors and response times. An in-cluster probe checks the home page every 30 seconds.

| Alert | Condition |
| --- | --- |
| EasyShopRunning | Shop and database respond |
| EasyShopDown | Shop or database fails to respond for one minute |
| EasyShopSlow | Page response exceeds two seconds for five minutes |
| EasyShopErrors | Server error rate exceeds 5% for five minutes |
| MongoDBDown | Exporter cannot reach MongoDB for two minutes |
| ArgoCDOutOfSync | Git and cluster differ for 15 minutes |
| ArgoCDDegraded, ArgoCDSyncFailed | Application is not healthy, or its deployment failed |
| JenkinsDown | Jenkins does not answer |

## Slack integration and automated notifications

Alertmanager sends alerts and pipeline results to the private channel `#easyshop-alerts`. It is the only part that knows the Slack address.

```mermaid
flowchart LR
    A[Shop, MongoDB, Argo CD, Kubernetes] --> P[Prometheus]
    P -->|Alert rules| M[Alertmanager]
    J[Jenkins: tests, SonarQube, Trivy, Gitleaks] -->|Result of each run| M
    M -->|Groups, removes duplicates| S[Slack: easyshop-alerts]
```

| Source | Messages | Evidence |
| --- | --- | --- |
| EasyShop | Down, slow, server errors, solved, daily "is working" | Down, solved and "is working" verified with real events; the others never fired |
| Argo CD | Cluster differs from Git, not healthy, deployment failed | Difference verified with a real event; the others never fired |
| Jenkins | One result for each run, with unit tests, SonarQube, Trivy and Gitleaks | Verified with marked tests; the message of a real run is still open |
| MongoDB, Jenkins server | Cannot be reached | Rules checked; never fired |
| Kubernetes | Crashing pods, failed jobs, full disks | Active; not tested one by one |

Each message shows the project, environment, source, severity and time. Pipeline messages add the build and the commit. Repeated alerts give one message, and every solved problem is reported.

| Pipeline | Warning and critical | Solved |
| --- | --- | --- |
| ![Pipeline messages](docs/images/slack-pipeline.png) | ![Warning and critical](docs/images/slack-alerts.png) | ![Solved](docs/images/slack-solved.png) |

```bash
bash scripts/gcp/set-slack-webhook.sh # connect the channel; the input stays hidden
bash scripts/gcp/test-slack.sh        # send messages marked [TEST]; does not touch the shop
```

The webhook address is stored only in the cluster. Do not expose it in logs, screenshots or Git. Routes, test results, security, troubleshooting and benefits: [Slack guide](docs/gcp/slack.md).

## Repository layout

```text
src/, public/, .db/        Application, assets and catalogue
tests/                     Unit, live API and browser tests
Dockerfile, compose*.yaml  Container builds and isolated test runtime
Jenkinsfile.gcp            Google Cloud CI/CD pipeline
Jenkinsfile                Azure registry pipeline
infrastructure/
  terraform/gcp/           Bootstrap and dev environment
  sonarqube/               Quality gate configuration
  monitoring-images/       Rebuild of the monitoring images
deploy/
  gke/                     Platform, database, migration, app, optional public access
  gitops/gcp/              Argo CD settings, projects and applications
monitoring/                Metrics, exporters, alerts and dashboards
scripts/
  gcp/                     Platform lifecycle, backup and CI setup
docs/
  gcp/                     Cloud guides and reports
  architecture/            Draw.io file, animated HTML, build script
  images/                  Diagrams and screenshots
legacy/                    Unused upstream AWS files
```

## Storefront

| Feature | Feature |
| --- | --- |
| ![Dark homepage](docs/images/home-dark.png) | ![Department menu](docs/images/mega-menu.png) |
| ![Catalogue](docs/images/product-listing.png) | ![Product details](docs/images/product-detail.png) |
| ![Cart](docs/images/cart.png) | ![Checkout](docs/images/checkout.png) |
| ![COD confirmation](docs/images/cod-confirmation.png) | ![Order history](docs/images/order-history.png) |
| ![Sign in](docs/images/sign-in.png) | ![Registration](docs/images/sign-up.png) |
| ![PayPal mock checkout](docs/images/paypal-mock-checkout.png) | ![Mock approval](docs/images/paypal-mock-approval.png) |

<p><img src="docs/images/mobile-home.png" width="30%" alt="Mobile home"> <img src="docs/images/mobile-listing.png" width="30%" alt="Mobile catalogue"> <img src="docs/images/mobile-cart.png" width="30%" alt="Mobile cart"></p>

Shipping and tax are fixed demo amounts of $10 each. The PayPal pictures show a local stand-in, not a real payment.

## Tests

```bash
npm run lint
npm run typecheck
npm test
npm run test:live   # isolated copy, port 3301
npm run test:e2e    # browser tests, see playwright.config.ts
```

[Engineering achievements](#engineering-achievements) lists the results with date and commit. The [test report](docs/gcp/testing.md) also contains the failed runs, the traffic tests and what was not tested. The traffic test describes this small platform. It is not a capacity guarantee.

## Security

![Network and access](docs/images/gcp-network.svg)

| Control | Implementation |
| --- | --- |
| No public entry | no public address, no load balancer. SSH only through Identity-Aware Proxy, the cluster API only with IAM |
| Least privilege | Jenkins can start two Argo CD applications. It cannot read secrets or change the database |
| Secrets | Secret Manager, read as files. No value in Git, images or the Terraform state |
| Supply chain | scans for secrets, code and packages, an SBOM, images pinned by digest |
| Containers | no root, read-only file system, no Linux capabilities |
| Network | closed by default. Only the shop, its jobs and the exporter reach MongoDB |
| Application | same-origin check, input validation, script nonces, login limiter |

The Terraform scan is not part of the pipeline. Its raw result on 28 December 2026 was 1 CRITICAL, 1 HIGH, 2 MEDIUM and 5 LOW:

| Finding | Assessment |
| --- | --- |
| GCP-0061, HIGH | approved exception. The rule protects an IP endpoint, and this cluster has none. Next review on 28 March 2027 |
| GCP-0027, CRITICAL | false positive. The firewall rule is limited by service account, which the scanner does not read |

Both stay visible in each raw scan. No manual penetration test was done. Reports: [security](docs/gcp/security.md), [web and API](docs/gcp/web-security.md), [data protection](docs/gcp/data-protection.md).

## Privacy and data protection

Use invented customer data only. The shop has a privacy notice, a download of personal data and account deletion. A daily job deletes carts after 90 days and removes personal data from closed orders after 365 days. These functions passed their tests on 28 December 2026 and are not deployed yet. The periods are choices for this demonstration.

The project does not claim GDPR compliance. An operator with real customers must add its legal details and check the legal periods: [data protection assessment](docs/gcp/data-protection.md).

## Cost

Estimate with list prices, without VAT: about €0.27 an hour while both machines run, which is about €194 for 720 hours. While paused, disks and registry cost about €0.30 a day. A budget alert at €100 sends mail. It does not stop spending.

```bash
bash scripts/gcp/platform.sh pause    # stops both machines, keeps all data
bash scripts/gcp/platform.sh resume   # about three minutes
```

On Windows, `powershell -ExecutionPolicy Bypass -File scripts\gcp\platform.ps1 pause` does the same.

## Troubleshooting

| Problem | Action |
| --- | --- |
| Portal unavailable | Keep `platform.sh open` running; check `platform.sh status` after resume |
| Invalid request origin | Review the authorized Cloud Shell address; run `bash scripts/gcp/platform.sh address` if appropriate |
| Cloud Shell preview connection fails | Restart the access tunnel |
| Argo CD OutOfSync | Inspect the diff and source revision; after approval, `bash scripts/gcp/platform.sh sync easyshop-app` reconciles Git state |
| Docker startup failure | `docker compose logs --tail 100 mongodb-init migration app` |
| Port 3300 in use | `Get-NetTCPConnection -LocalPort 3300 -State Listen` |
| Slack notification missing | Check Alertmanager routing, alert state, webhook secret reference and channel authorization without printing secrets |
| Git authentication fails | Verify the cached PAT or CLI login and repository permissions; never paste credentials into logs |

## Limitations

| Gap | Needed for production |
| --- | --- |
| One node, one database member | at least two nodes and three members, in more than one zone |
| About 55 requests a second | a second node |
| No TLS between shop and MongoDB, because both run on one node | TLS before a second node is added |
| Login limiter counts in each pod | a shared counter |
| Unpaid PayPal orders keep their stock until they are cancelled | automatic cancellation |
| One person gives both approvals | two people |
| No public address, no real sign-in or payment test | domain, certificate and tests with real accounts |
| Thirteen grocery products have no picture | pictures |

## Credits and license

Based on [TWS E-Commerce App](https://github.com/LondheShubham153/tws-e-commerce-app). The Git history keeps the original authors. MIT license, see [LICENSE](LICENSE).
