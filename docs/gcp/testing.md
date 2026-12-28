# Test report

All tests ran on 27 December 2026 against the deployed platform, unless noted.

## Pipeline

| Run | Purpose | Result |
| --- | --- | --- |
| 4 | Publish and deploy with both approvals | passed |
| 5 | Normal run | failed: containers had no network. Setup script fixed |
| 6 | Normal run | failed: lint error in a deployment script. Fixed |
| 7 | Normal run | passed: 928 unit tests, 39 live tests, coverage 61.1 % |
| 8 | Quality gate set to 99 % coverage on purpose, publication requested | stopped at the gate, nothing was published. Gate restored |
| 9 | Normal run | stopped at the gate: two real findings in a new script. Fixed |
| 10 | Normal run with the fix | passed, now with scans of packages and manifests |

## Traffic

Read-only requests from inside the cluster: home page, product lists, search and a product.

| Users at once | Shop pods | Requests a second | Median | 95 % faster than | Failed |
| --- | --- | --- | --- | --- | --- |
| 10 | 2 | 52 | 0.12 s | 0.6 s | 0 |
| 50 | 2 | 55 | 0.7 s | 2.3 s | 0 |
| 150 | 2 | 54 | 2.3 s | 5.7 s | 0 |
| 50 | 3 | 57 | 0.8 s | 2.1 s | 0 |
| 150 | 3 | 60 | 2.4 s | 6.7 s | 87 of 7,169 |
| 150, with the patient health check | 3 | 54 | 2.3 s | 6.8 s | 0 of 9,795 |

The limit is about 55 requests a second. The third pod adds little, because the machine is then full; more throughput
needs a second node. In the fifth test Kubernetes restarted a busy pod after slow health checks. The check now waits longer.

## Operation

| Test | Result |
| --- | --- |
| Register, wrong password, sign in, cart, order, stock, cancel | 11 of 11 passed, test customer deleted |
| Slack, 28 December | failed, passed, warning, critical and solved arrived; five repeats gave no message. [Details](slack.md) |
| Shop switched off | "Problem" in Slack after about 90 seconds, Argo CD reports the difference. After the repair "Solved" and "EasyShop is working" |
| Portals through the tunnel | 82 of 82 pages complete. Under constant use, short waits of one to two seconds, rarely longer. `kubectl port-forward`, used before, completed 1 of 25 shop pages |
| Snapshot restored to a temporary disk | same document counts as the live database |
| MongoDB pod replaced | data kept |
| Deployment rolled back by hand | shop answered, Argo CD reported the difference and returned to Git |
| GitOps on a temporary branch and namespace | sync, drift detected, repaired, foreign destination refused, all removed |
| Terraform drift | none |
| Daily clean-up of personal data, isolated copy | one old order and one old cart changed; open, disputed and new records untouched; second run found nothing |
| Pause and resume | resume in 3 minutes, all data kept. The first pause hung for 12 minutes on the last shop pod; it finished 105 seconds after the fix in `app.yaml` |

## Not tested

- Browser tests on the cluster. They must not run against the real shop database. All 83 passed on 28 December 2026 in an
  isolated copy, with the privacy functions. The 39 live tests passed there too.
- Google sign-in and PayPal with real accounts.
- The public address with HTTPS, which is not deployed.
- Replacing the live database disk with a snapshot.
