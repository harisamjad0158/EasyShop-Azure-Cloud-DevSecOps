# Commits the GCP files to the branch feature/gcp-deployment and pushes that branch only.
#   powershell -ExecutionPolicy Bypass -File scripts\gcp\push-branch.ps1
$ErrorActionPreference = 'Stop'
$branch = 'feature/gcp-deployment'
$paths = 'deploy/gke', 'deploy/gitops', 'Jenkinsfile.gcp', 'scripts/gcp', 'docs/gcp', 'infrastructure/terraform/gcp'
function Check($what) { if ($LASTEXITCODE -ne 0) { throw "$what failed" } }

Set-Location "$PSScriptRoot\..\.."
if ((git branch --show-current) -ne $branch) { throw "The current branch is not $branch" }

# Continue from the branch on GitHub, if it exists. The files on this PC do not change.
if (git ls-remote --heads origin $branch) {
    git fetch --quiet origin $branch
    Check 'git fetch'
    git reset --quiet --soft FETCH_HEAD
    Check 'git reset'
}

git add -- $paths
Check 'git add'
$other = git diff --cached --name-only | Where-Object {
    $file = $_
    -not ($paths | Where-Object { $file -eq $_ -or $file.StartsWith("$_/") })
}
if ($other) { throw "Other files are staged too: $other" }

gitleaks git --pre-commit --staged --redact --no-banner
Check 'Secret scan'

if (git diff --cached --name-only) {
    git commit --quiet -m 'gcp: add Terraform, GKE manifests, Argo CD applications and the Jenkins pipeline'
    Check 'git commit'
}
git push --set-upstream origin $branch
Check 'git push'
git log --oneline -2
git show --stat --format= HEAD
