# Only the containers. deploy/gke/create-secrets.sh adds the values, so none reaches the state.
locals {
  secret_readers = {
    jwt-secret            = "app"
    mongodb-uri           = "app"
    mongodb-root-password = "mongodb"
    mongodb-app-password  = "mongodb"
    mongodb-keyfile       = "mongodb"
  }
}

data "google_project" "this" {}

resource "google_secret_manager_secret" "easyshop" {
  for_each  = local.secret_readers
  secret_id = "easyshop-${each.key}"

  replication {
    user_managed {
      replicas {
        location = var.region
      }
    }
  }

  lifecycle {
    prevent_destroy = true
  }
}

# Each Kubernetes service account reads only its own secrets.
resource "google_secret_manager_secret_iam_member" "reader" {
  for_each  = local.secret_readers
  secret_id = google_secret_manager_secret.easyshop[each.key].id
  role      = "roles/secretmanager.secretAccessor"
  member    = "principal://iam.googleapis.com/projects/${data.google_project.this.number}/locations/global/workloadIdentityPools/${var.project_id}.svc.id.goog/subject/ns/${var.namespace}/sa/${each.value}"

  # The identity pool appears with the first cluster.
  depends_on = [google_container_cluster.easyshop]
}
