# Security report

State on 27 December 2026. Diagram: [network and access](../images/gcp-network.svg).

## Scans

| Scan | Result |
| --- | --- |
| Gitleaks, files and full Git history | 0 secrets |
| Trivy, image of the shop | 0 HIGH, 0 CRITICAL, unfixed findings included |
| Trivy, source packages | 0 HIGH, 0 CRITICAL, 0 secrets |
| Trivy, `deploy/` and `monitoring/` | 0 HIGH, 0 CRITICAL |
| Trivy, Terraform | 1 HIGH, explained below; 1 MEDIUM and 5 LOW |
| SonarQube | 0 open bugs, vulnerabilities and code smells |

The pipeline runs all of them except the Terraform scan, and stops at the first finding.

**The HIGH finding in Terraform (GCP-0061)** asks for a list of networks that may reach the cluster's IP endpoint. This
cluster is used through its DNS endpoint, where Google checks login and IAM for every request.

## Open findings

The images of the monitoring tools come from their publishers. They are private and not part of the publication gate:

| Image | HIGH | CRITICAL |
| --- | --- | --- |
| Grafana 13.4.1 | 85 | 0 |
| Alertmanager 0.35.1 | 14 | 0 |
| Prometheus 3.17.0 | 12 | 0 |
| MongoDB exporter 0.56.0 | 7 | 0 |
| Blackbox exporter 0.30.0 | 6 | 0 |
| Node exporter 1.13.1 | 6 | 0 |
| Operator, config reloader, sidecar, kube-state-metrics | 0 | 0 |

Fixed versions of the affected libraries exist, so update the charts when the publishers release new images.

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
- No penetration test was done.
