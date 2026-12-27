# Publishes the verified MongoDB, Argo CD and Redis images from Docker Desktop to the private registry.
# Changes no container or volume. Stops if an image differs from the scanned one.
#   powershell -ExecutionPolicy Bypass -File scripts\gcp\publish-images.ps1 -Account <google account>
param([Parameter(Mandatory)][string]$Account)
$ErrorActionPreference = 'Stop'
$registryHost = 'europe-west1-docker.pkg.dev'
$registry = "$registryHost/easyshop-gcp-261227/easyshop"
$evidence = 'D:\EasyShop-GCP-Cloud-Evidence'
function Check($what) { if ($LASTEXITCODE -ne 0) { throw "$what failed" } }

$inventory = (Get-Content "$evidence\existing-artifact-inventory.json" -Raw | ConvertFrom-Json).images
$images = @(
    @{ Key = 'mongodb'; Target = 'mongodb:8.0.40-hardened-r2' },
    @{ Key = 'argocd';  Target = 'argocd-hardened:v3.6.7-hardened-20261227' },
    @{ Key = 'redis';   Target = 'redis-hardened:8.6.10-gcp-20261227' }
)

# Docker knows the Argo CD image by its Azure name. The saved archive is the same image.
$argocd = 'acreasyshop1d6f00be6344.azurecr.io/easyshop-cloud/argocd-hardened:v3.6.7-hardened-20261227'
$archive = 'D:\EasyShop-Azure-Cloud-Evidence\stage11\argocd-hardened-20261227\argocd-hardened-v3.6.7-linux-amd64.oci.tar'
$inventory.argocd.local = $argocd
if (-not (docker image ls --quiet $argocd)) {
    Write-Host 'Loading the saved Argo CD image. This takes a minute.'
    docker load --input $archive
    Check 'Loading the Argo CD image'
}

# First check all images, then push.
foreach ($image in $images) {
    $known = $inventory.($image.Key)
    $id = docker image inspect --format '{{.Id}}' $known.local
    Check "Finding $($known.local)"
    if ($id -ne $known.id) { throw "$($known.local) is not the scanned image" }
    if ($known.highCritical -ne 0 -or $known.secrets -ne 0) { throw "$($known.local) did not pass the scan" }
}

gcloud auth print-access-token --account $account | Out-Null
Check "Sign-in as $account. Run: gcloud auth login $account"
# cmd passes the token on byte for byte. PowerShell can add a byte order mark, which the registry rejects.
cmd /c "gcloud auth print-access-token --account $account | docker login https://$registryHost --username oauth2accesstoken --password-stdin"
Check 'Registry login'
try {
    $published = [ordered]@{ at = (Get-Date -Format o) }
    foreach ($image in $images) {
        $target = "$registry/$($image.Target)"
        docker tag $inventory.($image.Key).local $target
        Check "Tagging $target"
        docker push $target
        Check "Pushing $target"
        $digest = gcloud artifacts docker images describe $target --account $account --format 'value(image_summary.digest)'
        Check "Reading the digest of $target"
        $published[$image.Key] = "$registry/$($image.Target.Split(':')[0])@$digest"
    }
    $published | ConvertTo-Json | Set-Content "$evidence\published-images.json" -Encoding ASCII
    $published
}
finally { docker logout "https://$registryHost" }
