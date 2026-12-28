# Security report

State on 28 December 2026. Diagram: [network and access](../images/gcp-network.svg).
More: [web and API security](web-security.md), [data protection](data-protection.md).

## Scans

| Scan | Result |
| --- | --- |
| Gitleaks, files and full Git history | 0 secrets |
| Trivy, image of the shop | 0 HIGH, 0 CRITICAL, unfixed findings included |
| Trivy, source packages | 0 HIGH, 0 CRITICAL, 0 secrets |
| Trivy, `deploy/` and `monitoring/` | 0 HIGH, 0 CRITICAL |
| Trivy, Terraform, raw | 1 CRITICAL, 1 HIGH, 2 MEDIUM, 5 LOW |
| Trivy, Terraform, after review | 0 CRITICAL, 0 HIGH: one verified false positive, one approved exception, see below |
| SonarQube | 0 open bugs, vulnerabilities and code smells |
| OWASP ZAP, isolated copy | 0 HIGH in the completed scan, 3 kinds of MEDIUM |

The pipeline runs all of them except the Terraform scan and ZAP, and stops at the first finding.

## Reviewed Terraform findings

Scanner: Trivy 0.77.0, `trivy config`, 28 December 2026. Neither rule is switched off. Both still appear in every raw scan.

### GCP-0061, HIGH: approved exception

| Item | Value |
| --- | --- |
| Resource | `google_container_cluster.easyshop` in `gke.tf` |
| The rule expects | `master_authorized_networks_config`, a list of networks that may reach the IP endpoint |
| Terraform | `ip_endpoints_config { enabled = false }`, only the DNS endpoint is used |
| Live cluster | `ipEndpointsConfig.enabled: false`, no authorized networks |
| Classification | not applicable: there is no IP endpoint that a list could protect |
| Approval | by the project owner on 28 December 2026, for this rule and this cluster only |
| Next review | 28 March 2027, or at once if the IP endpoint is switched on, the cluster is replaced or access changes |

| Check on 28 December 2026 | Result |
| --- | --- |
| Request without login to `/version` and `/api/v1/secrets` | 403 |
| Request with an invalid token | 401 |
| Client certificates, legacy authorization | off |
| Terraform drift | none |
| Google roles | one human owner. The Jenkins account may view the cluster and write logs. The three secrets that were checked have one reader each |
| Cluster administrators | no user or service account is bound, only the built-in group |
| Service account of the shop | cannot read secrets, delete pods or create deployments |
| Audit log | administrative actions are recorded. Reads of data are not |
| VPC Service Controls | not used. They protect Google APIs such as Secret Manager and need a policy for the whole organization. For one owner who works from Cloud Shell the gain is small, and a wrong policy locks the owner out |
| Second factor of the owner | not visible to the project, check it by hand |

```bash
gcloud container clusters describe easyshop --zone europe-west1-b --format='yaml(controlPlaneEndpointsConfig)'
curl -s -o /dev/null -w '%{http_code} ' https://<DNS endpoint>/api/v1/secrets
terraform -chdir=infrastructure/terraform/gcp/environments/dev plan -detailed-exitcode
```

**Remaining risk.** The DNS endpoint answers from any network, so the Google account of the owner is the real lock. Turn on
[2-Step Verification](https://myaccount.google.com/signinoptions/two-step-verification), best with a passkey, and give
access only to accounts that need it.

### GCP-0027, CRITICAL: false positive

The rule reports `google_compute_firewall.portals` as open to every address, because it has no `source_ranges`. The rule
uses `source_service_accounts` instead: only the Jenkins VM may connect, and only to the cluster nodes. The live rule
shows the same two service accounts and no address range, and no machine has a public address. An address range in
addition would allow more, not less.

## Monitoring images

The publishers' images had 130 HIGH findings. Since 28 December 2026 the cluster runs images that were rebuilt with fixed
libraries and are pinned by digest. `scripts/gcp/build-monitoring-images.sh` publishes them only when all have 0 HIGH and
0 CRITICAL findings. Run it again regularly, because new findings appear over time.

## Access

| Who | May | May not |
| --- | --- | --- |
| Internet | nothing | reach any machine or service |
| Operator | open tunnels after Google login and IAM | |
| Jenkins VM | open the pages of the shop, Argo CD and the monitoring for the operator's tunnel, push images, start the sync of shop and import | read secrets, change the database, delete pods |
| Shop | read its two secrets, use the shop database | administer MongoDB |
| MongoDB | read its own secrets | read the secrets of the shop |
| Prometheus | read metrics on fixed ports | reach other ports |

Checked on the cluster: MongoDB refuses a missing login, a wrong password and administration by the shop user. A pod
without the right label gets no connection. Argo CD refuses a destination outside its project.

## Limits

- Prometheus and Alertmanager have no login. Whoever controls the Jenkins VM can open them.
- One person approves both pipeline steps. A team should split them.
- The portal passwords are created at setup and do not expire. Change them in each portal.
- Disks use Google's encryption keys, not your own.
- No manual penetration test was done.
