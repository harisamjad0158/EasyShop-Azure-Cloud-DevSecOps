# SonarQube for the CI pipeline

SonarQube Community Build and PostgreSQL run on the existing Jenkins VM in `/opt/easyshop-sonarqube`,
from the `compose.yaml` next to this file. Port 9000 listens on the VM's loopback address only.

- Open it: `ssh -N -L 127.0.0.1:9000:127.0.0.1:9000 <user>@<vm>`, then http://127.0.0.1:9000
- Secrets stay on the VM, readable by root only: `db.env` (database), `admin.pw` (web login), `ci.token` (analysis token).
- Jenkins knows the server as `SonarQube` and reads the token from the credential `sonarqube-token`.
  The token can only analyse the project `easyshop-azure-cloud` and expires on 2027-12-26.
- Quality gate `EasyShop CI`: everything in "Sonar way" for new code (last 30 days), and for all code
  reliability, security and security review rating A and at least 60 % coverage.
- Coverage counts `src/lib` and the API routes, as Vitest does. Pages and components are tested with Playwright.
