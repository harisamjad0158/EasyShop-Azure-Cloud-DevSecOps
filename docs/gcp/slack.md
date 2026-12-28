# Slack notifications

State on 28 December 2026. All messages go to the private channel #easyshop-alerts.

![Monitoring and Slack](../images/gcp-monitoring.svg)

## How it works

Everything takes one way: source, Alertmanager, Slack. Alertmanager is the only part that knows the Slack address. It
groups messages, removes duplicates and reports the end of a problem.

- Prometheus checks the shop, MongoDB, Argo CD, Kubernetes and Jenkins with the rules in `monitoring/easyshop/alerts.yaml`
  and the rules of the chart.
- Jenkins sends one result for each run with `scripts/ci/notify.sh`. The message contains the results of the unit tests,
  Gitleaks, SonarQube and Trivy. A problem with Slack never fails a build.
- The routes and the layout are in `monitoring/prometheus/values.yaml`.

Each message shows the project, environment, source, severity and time (UTC). A pipeline message also shows the build and
the commit. The title opens Grafana or the Jenkins run. These links work while `platform.sh open` is running.

## Events

| Source | Event | Severity | Verified |
| --- | --- | --- | --- |
| EasyShop | shop down and solved | critical | real event, 27 December |
| EasyShop | shop works, once a day and after a repair | status | real event, 28 December |
| EasyShop | pause notice | status | test, 27 December |
| Argo CD | cluster differs from Git | warning | real event, 28 December |
| Jenkins with SonarQube, Trivy, Gitleaks | run failed, run passed again | critical, status | marked test, 28 December |
| any | warning, critical, solved | warning, critical | marked test, 28 December |
| Jenkins | message sent by a real run | critical, warning, status | not yet: waits for the next run |
| EasyShop | slow answers, server errors | warning, critical | rule checked, never fired |
| MongoDB | exporter cannot reach the database | critical | rule checked, never fired |
| Argo CD | application not healthy, deployment failed | warning | rule checked, never fired |
| Jenkins | server does not answer | warning | rule checked, never fired |
| Kubernetes | rules of the chart, for example a crashing pod or a failed job | warning, critical | active, not tested one by one |

SonarQube, Trivy and Gitleaks do not send messages of their own. Their result is part of the pipeline message.

## Frequency

| Rule | Value |
| --- | --- |
| Alerts with the same name and severity | one message |
| Wait before the first message | 30 seconds, pipeline and status 5 seconds |
| Reminder while a problem lasts | critical 4 hours, warning 12 hours, status 24 hours |
| Shop down | hides "slow" and "server errors" |
| Jenkins down | hides the general "target down" alert for Jenkins |
| Severity info | no message |

## Setup

1. In Slack, create an incoming webhook for the channel.
2. In Cloud Shell, run `bash scripts/gcp/set-slack-webhook.sh`. The input stays hidden.
3. Run `bash scripts/gcp/platform.sh open` in a second tab, then `bash scripts/gcp/test-slack.sh`.

Result: messages with [TEST] arrive in the channel, and the script prints `OK` for each step.

## Test result

`test-slack.sh` sends invented alerts to Alertmanager. It touches no pod, no pipeline and no database.

| Step, 28 December 2026 | Expected | Result |
| --- | --- | --- |
| Pipeline failed at the quality gate | 1 message | 1 |
| Pipeline passed again | 1 message | 1 |
| Warning and critical | 2 messages | 2 |
| The same alert five more times | 0 messages | 0 |
| Both solved | 2 messages | 2, and 1 other message |
| Failed deliveries | 0 | 0 |

| Pipeline | Warning and critical | Solved |
| --- | --- | --- |
| ![Pipeline messages](../images/slack-pipeline.png) | ![Warning and critical](../images/slack-alerts.png) | ![Solved](../images/slack-solved.png) |

The pictures are real messages, cropped to the message area.

The other message said "Solved" for the Argo CD difference. The cause was the new version of the rule, not a repair.
The shop still differs from Git until the next deployment, so "Solved" for Argo CD is not verified yet.

## Security

- The webhook address is in the Kubernetes secret `alertmanager-slack` only. It is not in Git, Jenkins or a log.
- Alertmanager reads it from a file. Jenkins cannot read the secret.
- Messages contain no customer data, passwords or tokens.
- Alertmanager has no login. It has no public address, and you reach it through the Google tunnel only.
- If the address leaks, delete the webhook in Slack and run the setup again.

## Troubleshooting

| Problem | Cause and solution |
| --- | --- |
| No message arrives | Open http://127.0.0.1:9093. If the alert is there, check `kubectl -n monitoring logs alertmanager-prom-alertmanager-0 -c alertmanager` for Slack errors |
| Alertmanager does not start | The secret is missing. Run `set-slack-webhook.sh` |
| `test-slack.sh` cannot connect | The tunnel is closed. Run `platform.sh open` |
| The test counts one message too many | A real alert arrived at the same time. Compare with the channel |
| "The cluster differs from Git" after a push | Expected until the change is deployed. It fires after 15 minutes |
| No pipeline message | Search the end of the Jenkins log for `notify.sh` |
| No message while the platform is paused | Alertmanager runs in the cluster and is off too |

## Benefits

- Problems arrive without watching a dashboard, with source and severity.
- Each alert has an end, so the channel shows what is still open.
- One address to protect and one place to change the routes.
- No extra service and no extra cost on Google Cloud.
