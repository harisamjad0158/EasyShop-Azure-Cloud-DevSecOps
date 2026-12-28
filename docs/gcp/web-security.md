# Web and API security report

State on 28 December 2026. The tests ran against the image that runs on GKE, in an isolated copy with its own database.
This is an automated scan with targeted checks, not a manual penetration test.

## OWASP ZAP

| Run | Scope | Result |
| --- | --- | --- |
| 1 | all active rules, stopped before the end because 79,000 notices of the user agent test stalled ZAP | 1 alert "Source Code Disclosure - File Inclusion", details lost with the run |
| 2 | 16,428 addresses, at most 2 minutes for each active rule | 0 HIGH, 3 kinds of MEDIUM |

The alert of run 1 did not appear in run 2. A separate check asked 12 addresses for 8 source and system files (96 requests).
None returned file content. The alert is recorded as not reproduced.

Run 2 left out the user agent test and DOM-based cross-site scripting. Run 1 covered the second only in part. ZAP was not
signed in: pages behind the login were checked by the project's own tests.

| MEDIUM finding | Assessment |
| --- | --- |
| No anti-CSRF token in forms | accepted: requests from another origin are refused, the cookie is `SameSite=Lax` |
| `style-src 'unsafe-inline'` | accepted: image and animation libraries need it. Scripts need a nonce |
| No Content Security Policy on 2 addresses | open, low effect: files such as `robots.txt` do not pass the page proxy |

## Checks by topic

| Topic | Evidence | Result |
| --- | --- | --- |
| Orders of another customer | IT-31, IT-32 | refused |
| Cart and orders without a valid session | IT-08, IT-09, IT-17 | refused |
| Price sent by the browser | IT-19, IT-20, IT-26 | ignored, the server price is used |
| Order sent twice, or changed with the same key | IT-28, IT-29 | one order, conflict refused |
| Stock after a failed or cancelled order | IT-33, IT-35, IT-36 | correct |
| Customer changes the order status | IT-37 | refused |
| Forged Google token, changed state | browser tests, local stand-in | refused |
| Account deletion with a wrong password, email or session | unit and browser tests | refused |
| Session of a deleted account | unit and browser tests | cannot store a cart or order |
| SQL injection | ZAP | no finding |

## Limits

- Real PayPal payments and real Google sign-in were never tested.
- TLS of a public address was not tested, because there is no public address.
- A session is valid for 30 days.
- ZAP ran before the privacy functions were added. Those are covered by the project's own tests.
