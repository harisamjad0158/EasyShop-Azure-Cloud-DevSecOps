# Data protection assessment

State on 28 December 2026. This is a technical review of the code and the platform. It is not legal advice and does not
confirm GDPR compliance.

**Result: the technical controls are in place for a demonstration with invented data.** Before real customers use the
shop, the operator must complete the legal points at the end.

## Personal data

| Where | Data |
| --- | --- |
| Account | name, email, password hash, Google account id, addresses, wishlist, avatar |
| Order | name, addresses, email, phone, items, PayPal order and capture id |
| Snapshots | copies of both, daily, kept for seven days. Manual snapshots stay until deleted |

The order and account records have no field for card numbers.

## Rights of the customer

| Function | Where | Behaviour |
| --- | --- | --- |
| Privacy notice | `/privacy`, linked in the footer and at registration | data, purpose, retention, recipients, cookies |
| Download | `/profile/privacy`, `GET /api/auth/me/export` | profile, wishlist, cart and all orders, also hidden ones, as JSON |
| Deletion | `/profile/privacy`, `DELETE /api/auth/me` | needs email and password. Deletes account, cart and wishlist. Removes the customer from orders |
| Correction | `/profile` | name. The email address cannot be changed |

Deletion cancels unpaid open orders and returns their stock. It is refused while an order is prepared, shipped or under
payment review. Items, amounts, dates and PayPal numbers of closed orders stay. A session on another device can store no
new cart or order after the deletion.

## Retention

The CronJob `retention` runs every day at 03:30 UTC ([script](../../scripts/retention.ts), [job](../../deploy/gke/app/retention.yaml)).

| Data | Period | Setting |
| --- | --- | --- |
| Cart | 90 days after the last change | `RETENTION_CART_DAYS` |
| Name, address and contact in delivered or cancelled orders | 365 days after the last change | `RETENTION_ORDER_DAYS` |

The periods are choices for this demonstration. Accounts have no automatic deletion. Deleted data stays in the daily
snapshots for up to seven days.

## Controls

| Control | State |
| --- | --- |
| Passwords | bcrypt, left out of normal queries and of the download |
| Session | signed cookie, `HttpOnly`, `Secure` in production, `SameSite=Lax` |
| Cookies | only necessary ones, no tracking, so no consent banner |
| Logs | the shop writes only the kind of a login error, not its content |
| Separation of customers | tested, see the [web security report](web-security.md) |
| Database access | login required, network rules allow only the shop, its jobs and the exporter |
| Storage | encrypted by Google with Google's keys |
| Traffic to MongoDB | no TLS. The cluster has one node, so this traffic does not leave the machine. Add TLS before adding a node |
| Location | `europe-west1`, Belgium |
| Backup | daily snapshots, restore tested on 27 December 2026 |

## For the operator, before real customers

- Name and address of the operator in the privacy notice, and the legal basis for each use (article 13).
- Legal notice (Impressum): needed for a public commercial shop in Germany. This copy is private and names no company.
- Legal periods for invoices, which can be longer than the periods above.
- Contracts with processors, record of processing and an incident plan (articles 28, 30 and 33).
