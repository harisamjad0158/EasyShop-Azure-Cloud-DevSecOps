# Data protection assessment

State on 28 December 2026. This is a technical review of the code and the platform. It is not legal advice and does not
confirm GDPR compliance.

**Result: not ready for real customers.** Security controls are in place, but functions for the rights of customers are
missing. Use test data only until the open points are closed.

## Personal data

| Where | Data |
| --- | --- |
| Account | name, email, password hash, Google account id, addresses, wishlist, avatar |
| Order | name, addresses, email, phone, items, PayPal order and capture id |
| Snapshots | copies of both, daily, kept for seven days. Manual snapshots stay until deleted |

The order and account records have no field for card numbers.

## In place

| Control | State |
| --- | --- |
| Passwords | bcrypt, left out of normal queries |
| Session | signed cookie, `HttpOnly`, `Secure` in production, `SameSite=Lax` |
| Separation of customers | tested, see the [web security report](web-security.md) |
| Database access | login required, network rules allow only the shop, the import and the exporter |
| Storage | encrypted by Google with Google's keys |
| Location | `europe-west1`, Belgium |
| Backup | daily snapshots, restore tested on 27 December 2026 |

## Open

| Gap | GDPR article | Needed |
| --- | --- | --- |
| No privacy notice | 13 | page with purpose, legal basis, recipients and retention |
| Customers cannot delete their account | 17 | delete function, with rules for orders that must be kept |
| "Remove order" only hides the order | 17 | say so in the shop, or anonymise the order |
| No export of a customer's data | 15, 20 | export function |
| No retention period | 5(1)(e) | automatic deletion or anonymisation |
| No TLS setting found between shop and MongoDB | 32 | TLS in the cluster. Network rules limit access today |
| Processing records, contracts, incident plan | 28, 30, 33 | not reviewed, work for the operator |
