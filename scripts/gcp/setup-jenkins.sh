#!/usr/bin/env bash
# Installs Jenkins, SonarQube and the scanners on the private Jenkins VM. Safe to run again.
#   sudo bash setup-jenkins.sh <project id> <region>
set -euo pipefail
project=$1 region=$2
repo=https://github.com/harisamjad0158/EasyShop-Azure-Cloud-DevSecOps.git
export DEBIAN_FRONTEND=noninteractive
umask 022
step() { echo "== $(date +%T) $*"; }

step packages
snap remove google-cloud-cli >/dev/null 2>&1 || true # a snap cannot run for the user jenkins
k=/usr/share/keyrings
curl -fsSL https://pkg.jenkins.io/debian-stable/jenkins.io-2026.key -o $k/jenkins.asc
curl -fsSL https://packages.cloud.google.com/apt/doc/apt-key.gpg | gpg --dearmor --yes -o $k/gcloud.gpg
echo "deb [signed-by=$k/jenkins.asc] https://pkg.jenkins.io/debian-stable binary/" > /etc/apt/sources.list.d/jenkins.list
echo "deb [signed-by=$k/gcloud.gpg] https://packages.cloud.google.com/apt cloud-sdk main" > /etc/apt/sources.list.d/gcloud.list
# The package must not start Jenkins before it listens on the loopback address only.
printf '#!/bin/sh\nexit 101\n' > /usr/sbin/policy-rc.d; chmod +x /usr/sbin/policy-rc.d
trap 'rm -f /usr/sbin/policy-rc.d' EXIT
apt-get update -q
apt-get install -qy fontconfig openjdk-21-jre-headless git unzip jq nginx-light docker.io docker-buildx docker-compose-v2 google-cloud-cli \
  google-cloud-cli-gke-gcloud-auth-plugin kubectl
apt-get install -qy jenkins
rm -f /usr/sbin/policy-rc.d
# Google's image switches forwarding off, and then containers have no network.
echo net.ipv4.ip_forward=1 > /etc/sysctl.d/99-docker.conf
systemctl enable --now docker
usermod -aG docker jenkins

step scanners
cd "$(mktemp -d)"
gh() { curl -fsSLO "https://github.com/$1"; }
command -v trivy >/dev/null || {
  gh aquasecurity/trivy/releases/download/v0.77.0/trivy_0.77.0_Linux-64bit.deb
  gh aquasecurity/trivy/releases/download/v0.77.0/trivy_0.77.0_checksums.txt
  sha256sum -c --ignore-missing trivy_0.77.0_checksums.txt
  dpkg -i trivy_*.deb
}
command -v gitleaks >/dev/null || {
  gh gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz
  gh gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_checksums.txt
  sha256sum -c --ignore-missing gitleaks_8.30.1_checksums.txt
  tar xzf gitleaks_*.tar.gz -C /usr/local/bin gitleaks
}
command -v sonar-scanner >/dev/null || {
  z=sonar-scanner-cli-8.5.0.16571-linux-x64.zip
  curl -fsSLO "https://binaries.sonarsource.com/Distribution/sonar-scanner-cli/$z"
  curl -fsSLO "https://binaries.sonarsource.com/Distribution/sonar-scanner-cli/$z.sha256"
  echo "$(cut -c1-64 "$z.sha256")  $z" | sha256sum -c
  unzip -q "$z" -d /opt
  ln -sf /opt/sonar-scanner-*/bin/sonar-scanner /usr/local/bin/sonar-scanner
}

step sonarqube
src=/opt/easyshop-src; [ -d $src ] || git clone -q --depth 1 $repo $src
s=/opt/easyshop-sonarqube; mkdir -p $s; cp $src/infrastructure/sonarqube/compose.yaml $s/
printf 'vm.max_map_count=524288\nfs.file-max=131072\n' > /etc/sysctl.d/99-sonarqube.conf; sysctl -q --system
secret() { [ -s "$1" ] || (umask 077; printf %s "$2" > "$1"); }
p=$(openssl rand -hex 24)
secret $s/db.env "POSTGRES_PASSWORD=$p
SONAR_JDBC_PASSWORD=$p
"
secret $s/admin.pw "Aa1!$(openssl rand -hex 20)"
docker compose --project-directory $s up -d --quiet-pull
for _ in $(seq 90); do curl -fs http://127.0.0.1:9000/api/system/status | grep -q '"UP"' && break; sleep 4; done
key=easyshop-azure-cloud
# The password goes through stdin, so it never shows up in the process list.
api() { printf 'user = "admin:%s"\n%s\n' "$pw" "${extra-}" | curl -fsS -K - -X POST "http://127.0.0.1:9000/api/$1" "${@:2}"; }
if [ ! -s $s/ci.token ]; then
  pw=admin extra="data-urlencode = \"password=$(cat $s/admin.pw)\""
  api users/change_password -d login=admin -d previousPassword=admin || true
  extra=
  pw=$(cat $s/admin.pw)
  api projects/create -d project=$key --data-urlencode "name=EasyShop Cloud" -o /dev/null || true
  g='gateName=EasyShop CI'
  api qualitygates/copy --data-urlencode 'sourceName=Sonar way' --data-urlencode 'name=EasyShop CI' || true
  for m in software_quality_reliability_rating software_quality_security_rating security_review_rating; do
    api qualitygates/create_condition --data-urlencode "$g" -d metric=$m -d op=GT -d error=1 -o /dev/null || true
  done
  api qualitygates/create_condition --data-urlencode "$g" -d metric=coverage -d op=LT -d error=60 -o /dev/null || true
  api qualitygates/select --data-urlencode "$g" -d projectKey=$key
  api new_code_periods/set -d project=$key -d type=NUMBER_OF_DAYS -d value=30
  t=$(api user_tokens/generate -d name=jenkins -d type=PROJECT_ANALYSIS_TOKEN -d projectKey=$key | jq -re .token)
  secret $s/ci.token "$t"
fi

step jenkins
j=/var/lib/jenkins c=/var/lib/jenkins/casc
install -d -o jenkins -g jenkins -m 700 $c $c/secrets
secret $c/secrets/ADMIN_PW "$(openssl rand -hex 16)"
cp $s/ci.token $c/secrets/SONAR_TOKEN
cat > $c/job.groovy <<'J'
pipelineJob('EasyShop-GCP-CI') {
  description('Build, test, scan and publish EasyShop. Private to this project.')
  parameters { booleanParam('PUBLISH_IMAGE', false, 'Publish verified images to Artifact Registry') }
  definition {
    cpsScm {
      scm { git { remote { url('https://github.com/harisamjad0158/EasyShop-Azure-Cloud-DevSecOps.git') }; branch('*/feature/gcp-deployment') } }
      scriptPath('Jenkinsfile.gcp')
    }
  }
}
J
cat > $c/jenkins.yaml <<Y
jenkins:
  numExecutors: 1
  securityRealm:
    local:
      allowsSignup: false
      users: [{ id: admin, password: "\${ADMIN_PW}" }]
  authorizationStrategy:
    loggedInUsersCanDoAnything: { allowAnonymousRead: false }
  globalNodeProperties:
    - envVars:
        env:
          - { key: GCP_PROJECT_ID, value: $project }
          - { key: GCP_REGION, value: $region }
credentials:
  system:
    domainCredentials:
      - credentials:
          - string: { id: sonarqube-token, scope: GLOBAL, secret: "\${SONAR_TOKEN}" }
unclassified:
  location: { url: "http://127.0.0.1:8080/" }
  sonarGlobalConfiguration:
    buildWrapperEnabled: true
    installations:
      - { name: SonarQube, serverUrl: "http://127.0.0.1:9000", credentialsId: sonarqube-token }
jobs:
  - file: $c/job.groovy
Y
r=jenkinsci/plugin-installation-manager-tool/releases
v=$(curl -fsSLo /dev/null -w '%{url_effective}' https://github.com/$r/latest); v=${v##*/}
curl -fsSLo pim.jar "https://github.com/$r/download/$v/jenkins-plugin-manager-$v.jar"
java -jar pim.jar --war /usr/share/java/jenkins.war --plugin-download-directory $j/plugins --plugins \
  workflow-aggregator pipeline-stage-view pipeline-graph-view git github junit sonar ansicolor \
  timestamper ws-cleanup prometheus plain-credentials configuration-as-code job-dsl > plugins.log || { tail plugins.log; exit 1; }
chown -R jenkins:jenkins $j
mkdir -p /etc/systemd/system/jenkins.service.d
cat > /etc/systemd/system/jenkins.service.d/easyshop.conf <<U
[Service]
Environment="JENKINS_LISTEN_ADDRESS=127.0.0.1"
Environment="JAVA_OPTS=-Djava.awt.headless=true -Djenkins.install.runSetupWizard=false -Xmx1536m"
Environment="CASC_JENKINS_CONFIG=$c/jenkins.yaml"
Environment="SECRETS=$c/secrets"
U
systemctl daemon-reload; systemctl enable -q jenkins; systemctl restart jenkins
for _ in $(seq 60); do [ "$(curl -so /dev/null -w '%{http_code}' http://127.0.0.1:8080/login)" = 200 ] && break; sleep 3; done
step metrics
# Prometheus in the cluster reads this one path. The firewall lets only the pod range in.
cat > /etc/nginx/sites-available/default <<'N'
server {
  listen 9101;
  location = /prometheus/ { proxy_pass http://127.0.0.1:8080; }
  location / { return 404; }
}
N
systemctl enable -q nginx; systemctl restart nginx
step check
jk() { printf 'user = "admin:%s"\n' "$(cat $c/secrets/ADMIN_PW)" | curl -fsS -K - "http://127.0.0.1:8080/$1"; }
jk 'api/json?tree=jobs%5Bname%5D' ; echo
curl -fs http://127.0.0.1:9000/api/system/status; echo
ss -ltnH | awk '{print $4}' | sort -u | tr '\n' ' '; echo
step done
