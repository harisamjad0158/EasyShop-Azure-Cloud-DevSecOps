# 🛍️ EasyShop Azure Cloud - Modern E-commerce Platform

[![Next.js](https://img.shields.io/badge/Next.js-16.5.3-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3-61dafb?style=flat-square&logo=react)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-24-5fa04e?style=flat-square&logo=node.js)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-8.0-green?style=flat-square&logo=mongodb)](https://www.mongodb.com/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

EasyShop is a full-stack shop with 516 products in nine departments. This version has a new storefront, a transactional
checkout and a container setup that is ready to move to Azure. It is based on
[tws-e-commerce-app](https://github.com/LondheShubham153/tws-e-commerce-app) (MIT); its history and contributors are kept.

![Homepage in light mode](docs/images/home-light.png)

## ✨ Features

- 🎨 Light and dark mode on every page, from 360 px phones to wide screens
- 🔍 Search with suggestions, filters for price, colour and stock, sorting and pages
- 🛒 Cart drawer and cart page for guests and customers; a guest cart joins the account at sign-in
- ❤️ Wishlist, product comparison, quick view and picture zoom
- 💵 Cash on delivery with stock reservation and order history
- 💳 PayPal Checkout and 🔐 Google sign-in, both switched on with your own credentials
- 🐳 Small non-root container without a shell, health checks, and a repeatable catalogue import

| Dark mode | Departments |
|---|---|
| ![Dark homepage](docs/images/home-dark.png) | ![Department menu](docs/images/mega-menu.png) |
| ![Product list](docs/images/product-listing.png) | ![Product page](docs/images/product-detail.png) |
| ![Cart](docs/images/cart.png) | ![Checkout](docs/images/checkout.png) |
| ![Cash on delivery confirmation](docs/images/cod-confirmation.png) | ![Order history](docs/images/order-history.png) |
| ![Sign in](docs/images/sign-in.png) | ![Create account](docs/images/sign-up.png) |
| ![PayPal at checkout, local mock](docs/images/paypal-mock-checkout.png) | ![Local PayPal stand-in](docs/images/paypal-mock-approval.png) |

<p><img src="docs/images/mobile-home.png" width="30%" alt="Homepage on a phone"> <img src="docs/images/mobile-listing.png" width="30%" alt="Product list on a phone"> <img src="docs/images/mobile-cart.png" width="30%" alt="Cart on a phone"></p>

## 🚀 Start it

You need Docker Desktop and Node.js 24.

```bash
npm ci
npm run setup               # creates .env.local with random secrets
docker compose up -d --build --wait
```

Open **http://127.0.0.1:3300**. Stop it with `docker compose down`; the data stays in the volume.

For development without Docker, set `MONGODB_URI` to a MongoDB replica set, load `.env.local` and run `npm run migrate` and `npm run dev`.

Optional: [Google sign-in](docs/google-oauth.md) and [PayPal](docs/paypal.md).

## 🏗️ Architecture

```mermaid
flowchart LR
  B[Browser] -->|127.0.0.1:3300| A[app<br/>Next.js 16, Node 24]
  A -->|internal network| M[(mongodb<br/>replica set rs0)]
  I[mongodb-init] --> M
  S[migration<br/>.db/db.json] --> M
  A -.optional.-> G[Google]
  A -.optional.-> P[PayPal]
```

`mongodb` → `mongodb-init` → `migration` → `app`: the shop starts only after the whole catalogue is imported and checked.
MongoDB has no published port.

```text
.db/db.json          original catalogue
src/app              pages and API routes
src/components       storefront components
src/lib              commerce, payments, sign-in, security, state
scripts              setup, catalogue import, live checks, screenshots
tests                unit, integration, browser tests and local Google/PayPal stand-in
kubernetes           manifests for AKS
docs                 guides, pictures, original upstream guides
```

Rules the server enforces:

- Prices, totals and stock always come from the database, never from the browser.
- An order and its stock change happen in one transaction. A repeated request returns the same order.
- Cash on delivery is unpaid until the shop records the payment. PayPal is paid only after a verified capture.

Shipping ($10) and tax ($10) are the flat demo amounts of the original project, not real tax.

## 🧪 Tests

```bash
npm run lint && npm run typecheck && npm test
npm run test:live     # rebuilds, starts an isolated copy on port 3301, runs integration and browser tests
```

Results on 26 December 2026 (Windows 11, Docker Desktop, Chrome):

| Check | Result |
|---|---|
| Unit tests | 928 passed |
| Integration tests against the running containers | 39 passed |
| Browser tests: cart, checkout, accounts, layout at six widths and WCAG A/AA rules (axe) in both themes | 78 passed |
| `npm audit` | 0 vulnerabilities |
| Trivy, high and critical | 1 high in the base image (`libc6`, no fix available) |
| Login with real Google, payment in PayPal sandbox | not tested, credentials needed |

The isolated copy has its own database and never uses real accounts or money.

## ☁️ Azure

All settings are environment variables, so the same image runs in Docker and AKS. Before you apply `kubernetes/`:

1. Push the image to Azure Container Registry and replace `myregistry.azurecr.io`.
2. Replace `easyshop.example.com` in `04-configmap.yaml` and `10-ingress.yaml`.
3. Create `easyshop-secrets` yourself or from Key Vault with Workload Identity; `05-secrets.yaml` is only a template.
4. Use an Azure managed disk class instead of the local volume in `02-mongodb-pv.yaml`.

The manifests have not been deployed yet. `terraform/`, `Jenkinsfile` and the
[upstream guide](docs/upstream/aws-eks-guide.md) still come from the AWS version and need an Azure version in the next stage.

## ⚠️ Known limits

- Thirteen grocery products have no picture in the original repository and show a placeholder.
- The cart keeps one size and colour per product.
- Limits for sign-in attempts are kept in memory for each container.
- An unpaid PayPal order reserves its stock until it is cancelled.

## 📄 Licence

[MIT](LICENSE)
