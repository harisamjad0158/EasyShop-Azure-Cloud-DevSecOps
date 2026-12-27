output "registry" {
  value = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.easyshop.repository_id}"
}

output "jenkins_tunnel" {
  value = "gcloud compute ssh ${google_compute_instance.jenkins.name} --project ${var.project_id} --zone ${var.zone} --tunnel-through-iap -- -N -L 8080:127.0.0.1:8080 -L 9000:127.0.0.1:9000"
}

output "cluster_credentials" {
  value = "gcloud container clusters get-credentials ${google_container_cluster.easyshop.name} --project ${var.project_id} --zone ${var.zone} --dns-endpoint"
}
