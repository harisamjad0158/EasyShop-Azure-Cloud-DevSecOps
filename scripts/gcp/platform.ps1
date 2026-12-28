# Pauses, resumes or shows the Google Cloud machines from Windows. Needs the Google Cloud CLI.
#   powershell -ExecutionPolicy Bypass -File scripts\gcp\platform.ps1 pause | resume | status
# Paused, the disks, snapshots, registry and secrets are still charged. Nothing is deleted.
param([Parameter(Mandatory)][ValidateSet('pause', 'resume', 'status')][string]$Action)
$target = '--project', 'easyshop-gcp-261227', '--zone', 'europe-west1-b', '--quiet'
function Run { gcloud @args; if ($LASTEXITCODE -ne 0) { throw "gcloud $($args[0..2]) failed" } }
if ($Action -eq 'pause') {
    Run container clusters resize easyshop --node-pool main --num-nodes 0 @target
    Run compute instances stop easyshop-jenkins @target
}
if ($Action -eq 'resume') {
    Run compute instances start easyshop-jenkins @target
    Run container clusters resize easyshop --node-pool main --num-nodes 1 @target
}
Run compute instances list --project easyshop-gcp-261227 --format 'table(name,status,machineType.basename())'
