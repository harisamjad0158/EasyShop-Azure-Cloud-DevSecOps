# EasyShop — Azure Cloud DevSecOps

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/) [![Node.js](https://img.shields.io/badge/Node.js-24-green?logo=node.js)](https://nodejs.org/) [![MongoDB](https://img.shields.io/badge/MongoDB-8.0-green?logo=mongodb)](https://www.mongodb.com/) [![Azure](https://img.shields.io/badge/Azure-planned-0078D4)](https://azure.microsoft.com/) [![MIT](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

<img width="239" height="162" alt="{3FD9C22C-663E-42C1-A0CB-983CEC5FAA5E}" src="https://github.com/user-attachments/assets/90645bf6-21bc-476e-a680-0ba35f815b26" />
<img width="180" height="196" alt="{B1CB8601-8FCC-4D6B-A710-AE88417EB8BB}" src="https://github.com/user-attachments/assets/4d210f22-f690-4e58-88d0-623119fdcb18" />

EasyShop is a containerized online store and an Azure DevSecOps implementation project. The storefront retains the upstream catalogue of 516 products across nine departments, with responsive themes, customer accounts, shopping carts and transactional ordering. The local application is implemented; Azure delivery is the next engineering milestone.

![EasyShop storefront](docs/images/home-light.png)

**Contents:** [Architecture](#architecture) · [Status](#project-status) · [Run locally](#run-locally) · [Storefront](#storefront) · [Tests](#tests) · [Azure roadmap](#azure-roadmap) · [Security](#security) · [Troubleshooting](#troubleshooting) · [Cleanup](#cleanup)

## Architecture

![EasyShop current runtime and planned Azure DevSecOps architecture](docs/images/architecture.svg)

Solid connections represent the existing local configuration. Dotted connections require optional provider configuration. Orange dashed components describe the target cloud architecture, not deployed resources.

1. The developer works from GitHub and runs the storefront using Docker Compose. The browser connects to the Next.js application on port 3300.
2. MongoDB starts on a private container network. The initialization job configures the replica set and the migration job loads the original catalogue before the application starts.
3. The application handles commerce and account operations. Google and PayPal are optional external integrations; real provider credentials are required.
4. **Planned:** Terraform provisions Azure networking, identities, compute, registry and AKS; Ansible configures the Jenkins VM.
5. **Planned:** Jenkins builds, tests and scans the image, then publishes an approved immutable digest to ACR. Git manifests carry the approved deployment revision to Argo CD.
6. **Planned:** AKS runs the application and database with managed storage, Key Vault integration, monitoring and HTTPS ingress.

## Project status

| Area | Status |
|---|---|
| Local Docker application | Implemented; repository reports successful tests |
| Original catalogue | 516 products, nine departments (repository-reported) |
| Email accounts, cart, COD | Implemented; local tests reported |
| Google OAuth and PayPal | Integration present; real provider tests pending |
| Kubernetes manifests | Present; Azure adaptation and deployment pending |
| Terraform and Jenkinsfile | Upstream AWS configuration; Azure rewrite pending |
| ACR, AKS, Key Vault, Argo CD | Planned for this repository |
| Prometheus, Grafana, public HTTPS | Planned |

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS |
| Runtime | Node.js 24 |
| Data | MongoDB 8, replica set, Mongoose |
| Local containers | Docker Desktop, Docker Compose |
| Testing | Vitest, Playwright, integration tests, axe |
| Optional providers | Google OAuth, PayPal |
| Target infrastructure | Azure VM, VNet, NSG, ACR, AKS, Blob Storage, Key Vault, managed identities, managed disks |
| Target automation | Terraform, Ansible, Jenkins, Argo CD |
| Target security and monitoring | Gitleaks, SonarQube, Trivy, SBOM, Prometheus, Grafana, Azure Monitor |

## Repository layout

```text
.db/                 Original catalogue
src/app/             Pages and API routes
src/components/      Storefront UI
src/lib/             Commerce, authentication, payment and state logic
public/              Static assets
scripts/             Setup, migration and verification
tests/              Unit, integration and browser tests
kubernetes/          Deployment manifests (adaptation pending)
terraform/           Upstream infrastructure (Azure rewrite pending)
docs/                Guides and screenshots
  images/architecture.svg
  images/architecture.dot
compose.yaml         Local runtime
compose.test.yaml    Isolated test environment
Dockerfile           Application image
Jenkinsfile          Upstream pipeline (Azure rewrite pending)
.env.example         Environment template
```

## Run locally

Prerequisites: Git, Node.js 24, npm and running Docker Desktop with Linux containers.

```powershell
Set-Location D:\
git clone https://github.com/harisamjad0158/EasyShop-Azure-Cloud-DevSecOps.git
Set-Location EasyShop-Azure-Cloud-DevSecOps
npm ci
npm run setup
docker compose up -d --build --wait
docker compose ps
Start-Process 'http://127.0.0.1:3300'
```

If the repository is already cloned, use its existing directory instead. Setup generates local secrets in `.env.local`; never commit that file. Keep MongoDB internal to the Compose network. Optional configuration: [Google sign-in](docs/google-oauth.md) and [PayPal](docs/paypal.md).

## Storefront

| Dark theme | Department navigation |
|---|---|
| ![Dark homepage](docs/images/home-dark.png) | ![Mega menu](docs/images/mega-menu.png) |
| ![Catalogue](docs/images/product-listing.png) | ![Product details](docs/images/product-detail.png) |
| ![Cart](docs/images/cart.png) | ![Checkout](docs/images/checkout.png) |
| ![COD confirmation](docs/images/cod-confirmation.png) | ![Orders](docs/images/order-history.png) |
| ![Sign in](docs/images/sign-in.png) | ![Registration](docs/images/sign-up.png) |
| ![PayPal mock checkout](docs/images/paypal-mock-checkout.png) | ![Mock approval](docs/images/paypal-mock-approval.png) |

<p><img src="docs/images/mobile-home.png" width="30%" alt="Mobile home"> <img src="docs/images/mobile-listing.png" width="30%" alt="Mobile catalogue"> <img src="docs/images/mobile-cart.png" width="30%" alt="Mobile cart"></p>

Search, filtering, comparison, wishlist and image zoom support product discovery. Guest carts merge at login. Checkout uses server-authoritative totals and transactional stock changes. COD remains unpaid until collection; PayPal requires verified capture. Shipping and tax are fixed demo amounts ($10 each), not production tax calculations.

## Tests

```bash
npm run lint
npm run typecheck
npm test
npm run test:live
```

The live suite uses an isolated stack on port 3301. It must not use real accounts or money.

Historical results reported in the repository README on 26 December 2026 (not rerun for this documentation update):

| Check | Result |
|---|---:|
| Unit | 928 passed |
| Integration | 39 passed |
| Browser and accessibility | 78 passed |
| Total | 1,045 passed |
| npm audit | 0 reported vulnerabilities |
| Trivy HIGH/CRITICAL | 1 HIGH in base-image libc6; no fix reported at scan time |
| Real Google / PayPal Sandbox | Not tested; credentials required |

## Azure roadmap

Do not apply the inherited AWS Terraform or Jenkins configuration as an Azure deployment. The following stages are proposed, subject to quota, cost and security review.

| Stage | Deliverable |
|---|---|
| 1 | Azure Terraform backend, network and identities |
| 2 | Azure VM and Ansible-managed Jenkins |
| 3 | CI pipeline, code quality, image build, security scans and SBOM |
| 4 | Approved ACR publication by digest |
| 5 | AKS, Key Vault CSI, workload identity and managed storage |
| 6 | MongoDB, application manifests and Argo CD |
| 7 | Prometheus, Grafana, alerting and Azure Monitor |
| 8 | Ingress, DNS, TLS and final acceptance |

### Target Jenkins pipeline

Cleanup → Checkout → Environment checks → Dependency installation → Unit tests and code quality → Build application and required migration images → Runtime checks → Trivy and SBOM → Publication approval → ACR digest verification → Approved Git manifest update → Argo CD reconciliation.

Before deploying the Kubernetes manifests, replace the registry and hostname placeholders, configure secrets through Key Vault and replace local database storage with an appropriate Azure disk class. Validate all manifests and identity permissions before applying. Cloud deployment commands will be documented after the Azure configuration is implemented and verified.

## Security

- Keep environment secrets outside Git and image layers; use managed identities and Key Vault in Azure.
- Retain non-root application execution and private database networking.
- Validate stock, prices and payment state on the server; prevent duplicate order creation.
- Re-run dependency, secret and container scans before publication. Resolve or explicitly assess the historical HIGH finding before release.
- Complete real OAuth and PayPal Sandbox checks before enabling these integrations publicly.

Known limitations: 13 grocery items lack original images; cart variants are limited to one size/colour per product; login throttling is per container; unpaid PayPal orders reserve stock until cancellation. Distributed rate limiting, reservation expiry, production tax/shipping, backup and recovery remain release-readiness work.

## Troubleshooting

```powershell
docker info
docker compose ps -a
docker compose logs --tail 100 app mongodb mongodb-init migration
Get-NetTCPConnection -LocalPort 3300 -State Listen -ErrorAction SilentlyContinue
```

If Docker is unavailable, start Docker Desktop. If the application does not start, inspect initialization and migration logs before restarting. Check port conflicts without stopping unrelated containers. Never share unredacted logs containing credentials.

## Cleanup

```bash
docker compose down
```

This stops the local stack and preserves named volumes. Do not add `-v` unless you intend to delete its database. Azure resources may incur charges even when compute is stopped; review disks, registry, networking and storage before any approved cleanup. Do not destroy unrelated infrastructure.

## Credits and license

Based on [TWS E-Commerce App](https://github.com/LondheShubham153/tws-e-commerce-app). Original contributor history and MIT license are retained. See [LICENSE](LICENSE).
