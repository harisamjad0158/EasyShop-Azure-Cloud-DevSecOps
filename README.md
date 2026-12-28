# EasyShop | GCP Cloud DevSecOps Platform

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/) [![Node.js](https://img.shields.io/badge/Node.js-24-green?logo=node.js)](https://nodejs.org/) [![MongoDB](https://img.shields.io/badge/MongoDB-8.0-green?logo=mongodb)](https://www.mongodb.com/) [![Google Cloud](https://img.shields.io/badge/Google_Cloud-GKE-4285F4?logo=googlecloud&logoColor=white)](docs/gcp/README.md) [![Jenkins](https://img.shields.io/badge/CI%2FCD-Jenkins-D24939?logo=jenkins)](Jenkinsfile.gcp) [![GitOps](https://img.shields.io/badge/GitOps-Argo_CD-EF7B4D?logo=argo)](deploy/gitops/gcp/) [![MIT](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

<p align="center"><img width="239" alt="EasyShop logo" src="https://github.com/user-attachments/assets/90645bf6-21bc-476e-a680-0ba35f815b26" /> <img width="180" alt="EasyShop emblem" src="https://github.com/user-attachments/assets/4d210f22-f690-4e58-88d0-623119fdcb18" /></p>

EasyShop is a full-stack e-commerce application with 516 products across nine departments. The project demonstrates a reproducible cloud delivery lifecycle: infrastructure provisioning, automated build and testing, security gates, immutable artifact publication, GitOps deployment, observability and database recovery. It supports a local Docker environment and a private Google Kubernetes Engine (GKE) environment.

![EasyShop storefront](docs/images/home-light.png)

**Contents:** [Objectives](#objectives) · [Architecture](#architecture) · [Technology stack](#technology-stack) · [Status](#status) · [Run locally](#run-locally) · [Run on Google Cloud](#run-on-google-cloud) · [Addresses and ports](#addresses-and-ports) · [Pipeline](#pipeline) · [Database and recovery](#database-and-recovery) · [Monitoring](#monitoring) · [Slack](#slack-integration-and-automated-notifications) · [Repository layout](#repository-layout) · [Storefront](#storefront) · [Tests](#tests) · [Security](#security) · [Privacy](#privacy-and-data-protection) · [Cost](#cost) · [Troubleshooting](#troubleshooting) · [Limitations](#limitations)

## Objectives

- Provision repeatable infrastructure with Terraform and restrict administrative access.
- Build, test and scan application images before publication.
- Separate publication and deployment approvals; deploy the approved image by digest.
- Reconcile Kubernetes state with Git through Argo CD.
- Monitor application health, performance and infrastructure; route actionable alerts to Slack.
- Preserve database data and demonstrate recovery from backups.

## Architecture

<p align="center"><img src="docs/images/architecture-animated.gif" width="850" alt="Animated sketchnote of the EasyShop GCP delivery lifecycle" /></p>

[Static sketchnote](docs/images/architecture-sketchnote.svg) · [Animated HTML source (download and open locally)](docs/architecture/architecture-animated.html)

The sketchnote shows logical workflow stages, not physical network routes or a live deployment status. The detailed architecture below describes the platform topology.

![EasyShop on Google Cloud](docs/images/gcp-architecture.svg)

[Editable architecture for Draw.io](docs/architecture/easyshop-gcp.drawio)

1. The developer pushes code and manifests to GitHub. Jenkins checks out the source branch on a private VM.
2. Jenkins builds the images and runs tests, SonarQube, Gitleaks and Trivy. It generates an SBOM.
3. After publication approval, Jenkins publishes images to Artifact Registry and verifies their digests.
4. After deployment approval, Jenkins requests an Argo CD deployment of the approved digest.
5. Argo CD reconciles Git manifests with GKE. The cluster pulls the immutable image.
6. Secret Manager supplies runtime credentials as files. Credentials do not belong in Git or images.
7. Authorized users access the shop and portals through private tunnels. Google identity and IAM control infrastructure access.
8. Prometheus collects metrics, Grafana queries Prometheus, and Alertmanager routes alerts to Slack.
9. Scheduled MongoDB disk snapshots support recovery. A restore script compares restored data with the live data.

## Technology stack

| Layer | Technologies | Purpose |
| --- | --- | --- |
| Application | Next.js 16, Node.js 24 | Storefront and server APIs |
| Database | MongoDB 8.0 | Accounts, products, carts and orders |
| Infrastructure | Google Cloud, Terraform | VPC, IAM, GKE, VM, registry and secrets |
| Containers | Docker, Kubernetes | Reproducible runtime and orchestration |
| CI/CD | GitHub, Jenkins | Build, test and approval workflow |
| Security | SonarQube, Gitleaks, Trivy, SBOM | Quality, secrets and vulnerability checks |
| Artifacts | Artifact Registry | Immutable image storage |
| GitOps | Argo CD | Desired-state reconciliation |
| Observability | Prometheus, Grafana, Alertmanager, Slack | Metrics, dashboards and notifications |
| Access and secrets | IAP, IAM, Secret Manager | Restricted access and credential delivery |
| Recovery | Disk snapshots, backup scripts | Data protection and restore verification |

## Status

The following results are reported in the supplied project documentation for 27–28 December 2026. They are historical evidence, not a live health check or verification of the latest commit.

| Area | Reported state |
| --- | --- |
| Local Docker | Operational |
| GCP infrastructure | Deployed: private network, GKE, Jenkins VM, registry, secrets and budget alert |
| Jenkins | Quality/security gates and both approvals tested |
| Argo CD, MongoDB, shop | Deployed and tested |
| Monitoring | Deployed; shop-down alert delivered to Slack |
| Autoscaling | Two to three shop pods tested; further scaling requires a second node |
| Recovery | Daily snapshots retained seven days; restore tested |
| Public HTTPS | Intentionally not deployed; domain required by prepared manifests |
| Google sign-in and PayPal | Implemented; real credentials not tested |
| Privacy extension | Development reported; final integration, deployment and acceptance not established |
| Azure | Separate pipeline retained; Azure deployment outside this GCP branch scope |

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

Use the existing authorized project. Confirm billing and permission before resuming resources. Open [Cloud Shell](https://shell.cloud.google.com/) and select the intended project.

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

The password command reportedly writes credentials to the home directory. Review file permissions, keep these files private and never commit them. In Cloud Shell, select **Web preview > Change port**. On a local computer with the required Google Cloud and Kubernetes tools, use the loopback addresses below.

The supplied configuration uses `feature/gcp-deployment` in `EasyShop-Azure-Cloud-DevSecOps` as the Jenkins and Argo CD source. The GCP repository is the portfolio publication target. Verify that both repositories refer to the intended revision before deployment. Do not assume that publishing the portfolio repository updates the runtime.

For a new environment, see the [Google Cloud provisioning guide](docs/gcp/README.md).

## Addresses and ports

The platform uses private access. These addresses require the access tunnels to be running. Do not expose administrative services publicly.

| Service | Local address | Access |
| --- | --- | --- |
| EasyShop GKE | http://127.0.0.1:3400 | Shop account; `svc/app:3000` |
| Jenkins | http://127.0.0.1:8080 | Authorized admin; private VM |
| SonarQube | http://127.0.0.1:9000 | Authorized admin; private VM |
| Argo CD | https://127.0.0.1:8443 | Authorized admin; Cloud Shell preview port 8081 |
| Grafana | http://127.0.0.1:3000 | Reported anonymous read; admin to edit |
| Prometheus | http://127.0.0.1:9090 | Private tunnel |
| Alertmanager | http://127.0.0.1:9093 | Private tunnel |
| EasyShop Docker | http://127.0.0.1:3300 | Shop account |

MongoDB uses port 27017; Jenkins metrics use port 9101. The reported network policy restricts database access to the shop, catalogue import and exporter, and Jenkins metrics to the pod range. Keep exact internal CIDRs, credential locations and live infrastructure identifiers in private operator documentation. Review anonymous dashboard access before any change to exposure.

## Pipeline

![GCP delivery pipeline](docs/images/gcp-pipeline.svg)

The `EasyShop-GCP-CI` Jenkins job uses [`Jenkinsfile.gcp`](Jenkinsfile.gcp). Without `PUBLISH_IMAGE`, the pipeline stops after verification. Use **Build with Parameters** to start a build. SonarQube currently uses the project key `easyshop-azure-cloud` according to the supplied README.

| Gate | Acceptance condition |
| --- | --- |
| Gitleaks | No detected secrets in scanned files/history |
| Build and tests | Build, unit and live tests pass |
| SonarQube | Reliability, security and review ratings A; coverage at least 60% |
| Trivy and SBOM | No HIGH/CRITICAL findings in scanned images, packages and manifests under the reported gate policy; SBOM generated |
| Publication approval | Authorized approval before registry push |
| Artifact verification | Published digest matches tested image |
| Deployment approval | Authorized approval before synchronization |
| Argo CD and runtime | Sync succeeds and application responds |

For each release, record source SHA, Jenkins build number, test results, scan results, image digest and deployed revision. Historical results do not replace checks on changed source or artifacts.

## Database and recovery

MongoDB stores application data. The catalogue import initializes product data. Server-side checks enforce prices, totals and stock. Guest carts merge at sign-in. Cash-on-delivery orders remain unpaid until collection.

The documented backup strategy uses daily disk snapshots with seven-day retention. Restore verification has been reported. A snapshot alone does not establish application-consistent recovery or a guaranteed recovery time. Record snapshot time, restore duration, data comparison and recovery limitations in the test report. Use an isolated restore target and synthetic data for destructive tests.

The current single-member database and single-node cluster do not provide high availability. See [data protection](docs/gcp/data-protection.md) and the [GCP guide](docs/gcp/README.md) for operational procedures.

## Monitoring

![Grafana dashboard](docs/images/gcp-grafana.png)

The EasyShop Grafana dashboard is version-controlled in [`monitoring/easyshop/dashboard.json`](monitoring/easyshop/dashboard.json). Prometheus monitors the shop, MongoDB, cluster, Argo CD and Jenkins. Shop pods expose request counts, errors and response times. An in-cluster probe checks the home page every 30 seconds.

| Alert | Reported condition |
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
deploy/
  gke/                     Platform, database, migration, app, optional public access
  gitops/gcp/              Argo CD settings, projects and applications
monitoring/                Metrics, exporters, alerts and dashboards
scripts/
  gcp/                     Platform lifecycle, backup and CI setup
docs/
  gcp/                     Cloud guides and reports
  architecture/            Animated HTML source, Draw.io file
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

Shipping and tax are fixed demo amounts of $10 each. PayPal mock checkout is not evidence of live payment processing.

## Tests

```bash
npm run lint
npm run typecheck
npm test
npm run test:live # isolated copy, port 3301
```

### Historical execution evidence

| Check | Reported result | Environment / date |
| --- | --- | --- |
| Unit tests | 928 passed | GCP Jenkins, 27 Dec 2026 |
| Live API | 39 passed | GCP Jenkins, 27 Dec 2026 |
| SonarQube | Gate passed; 61.1% coverage; 0 bugs, 0 vulnerabilities | GCP Jenkins, 27 Dec 2026 |
| Gitleaks and Trivy | 0 secrets; 0 HIGH; 0 CRITICAL in reported scan scope | GCP Jenkins, 27 Dec 2026 |
| Registration, sign-in, cart, order, cancellation | 11/11 passed | GKE, 27 Dec 2026 |
| Load test | 150 concurrent users; 9,795 requests; 0 failures; ~54 requests/s | GKE, 27 Dec 2026 |
| Browser and accessibility | 83 passed | Isolated database, 28 Dec 2026 |

A later development report states that 952 unit tests passed after privacy changes. The final revision, integration tests, browser tests and deployment evidence for that change were not supplied. Do not combine these counts with the earlier release results.

See the [test report](docs/gcp/testing.md). Load-test results describe the tested environment only; they are not a production capacity guarantee.

## Security

The reported platform uses private network access, IAP for SSH, Google identity and IAM for cluster access, scoped service accounts, Secret Manager, non-root containers, read-only filesystems, restricted network policies and digest-pinned images.

| Control | Purpose |
| --- | --- |
| IAM and service accounts | Restrict infrastructure and secret access |
| Private networking and IAP | Reduce public exposure |
| Gitleaks | Detect secrets in repository scope |
| SonarQube | Enforce code quality and security gate |
| Trivy and SBOM | Identify vulnerabilities and inventory dependencies |
| Immutable digests | Link tested and deployed artifacts |
| Network policies | Restrict workload communication |
| Backup and restore | Support recovery |

### Open findings and exceptions

Historical clean image scans do not establish that all infrastructure scans are clean. A later report identifies GCP-0061 (HIGH) and GCP-0027 (CRITICAL). GCP-0061 was reported as an exception based on disabled IP endpoints; GCP-0027 was reported as a possible false positive based on a source service-account restriction. Preserve raw findings, verify exact rule definitions and effective live configuration, and document scoped approval before final acceptance. MFA status requires operator confirmation. Do not claim zero unresolved infrastructure findings without final evidence.

See [security report](docs/gcp/security.md), [web and API security](docs/gcp/web-security.md) and [data protection](docs/gcp/data-protection.md).

<details><summary>Existing security evidence attachments (review for sensitive information before publication)</summary>

<img width="631" alt="Security evidence attachment 1" src="https://github.com/user-attachments/assets/f8b4c7df-6fc2-47dd-b532-2eab878557dd" />
<img width="935" alt="Security evidence attachment 2" src="https://github.com/user-attachments/assets/1883a445-e3b0-4612-91dd-83dc26250aab" />
<img width="938" alt="Security evidence attachment 3" src="https://github.com/user-attachments/assets/8de0903c-e264-4067-9175-1b6ebd48f0f4" />

</details>

## Privacy and data protection

Use synthetic customer data only. The operator's legal details are missing. A later development report describes a privacy notice, personal data export, account deletion and scheduled retention cleanup. Final deployment and integration evidence are not established. Treat the proposed 90-day cart and 365-day closed-order retention periods as demo defaults subject to legal review. Preserve records required by accounting and tax law. Verify authorization, cross-account isolation and deletion behavior before release. This project does not claim formal GDPR compliance.

## Cost

The supplied README estimates €0.27/hour while both machines run and €0.30/day while paused. At that hourly rate, 720 running hours cost €194.40 and 176 running hours cost €47.52 before additional charges. The original README quotes approximately €213 and €63 respectively; reconcile these estimates against actual billing, storage, registry, network charges, credits and VAT. A €100 budget alert is reported; a budget alert is not a spending cap.

Pause the platform when it is not required, after confirming the script behavior and operator authorization:

```bash
bash scripts/gcp/platform.sh pause
bash scripts/gcp/platform.sh status
```

Windows equivalent (review the script before running):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\gcp\platform.ps1 pause
```

The documented script stops both machines and retains data. Storage and other resources may continue to incur charges. Verify actual billing and resource state.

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

- One GKE node and one MongoDB member: no high availability.
- Login throttling is per pod; unpaid PayPal orders reserve stock until cancellation.
- Thirteen grocery products lack images.
- Public HTTPS is prepared but not deployed; Google sign-in and PayPal real credentials are not tested.
- Legal operator information, final privacy validation and infrastructure exception reconciliation remain open based on supplied evidence.

## Credits and license

Based on [TWS E-Commerce App](https://github.com/LondheShubham153/tws-e-commerce-app). Preserve original contributor history and the MIT license. See [LICENSE](LICENSE).
