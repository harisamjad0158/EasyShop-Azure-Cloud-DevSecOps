resource "google_artifact_registry_repository" "easyshop" {
  repository_id = "easyshop"
  location      = var.region
  format        = "DOCKER"

  docker_config {
    immutable_tags = true
  }

  # Trivy scans in the pipeline. The built-in scanner is billed per image.
  vulnerability_scanning_config {
    enablement_config = "DISABLED"
  }

  # Tagged images are never deleted, because the cluster pins them by digest.
  cleanup_policies {
    id     = "delete-untagged"
    action = "DELETE"
    condition {
      tag_state  = "UNTAGGED"
      older_than = "1209600s"
    }
  }

  lifecycle {
    prevent_destroy = true
  }
}

resource "google_artifact_registry_repository_iam_member" "writer" {
  repository = google_artifact_registry_repository.easyshop.name
  location   = var.region
  role       = "roles/artifactregistry.writer"
  member     = google_service_account.jenkins.member
}

resource "google_artifact_registry_repository_iam_member" "reader" {
  repository = google_artifact_registry_repository.easyshop.name
  location   = var.region
  role       = "roles/artifactregistry.reader"
  member     = google_service_account.nodes.member
}
