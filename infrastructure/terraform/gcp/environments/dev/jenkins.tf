resource "google_service_account" "jenkins" {
  account_id   = "easyshop-jenkins"
  display_name = "Jenkins VM"
}

resource "google_project_iam_member" "jenkins_logs" {
  project = var.project_id
  role    = "roles/logging.logWriter"
  member  = google_service_account.jenkins.member
}

# Read-only: the pipeline verifies deployments, Argo CD makes them.
resource "google_project_iam_member" "jenkins_cluster" {
  project = var.project_id
  role    = "roles/container.viewer"
  member  = google_service_account.jenkins.member
}

resource "google_compute_instance" "jenkins" {
  name                      = "easyshop-jenkins"
  machine_type              = var.jenkins_machine_type
  zone                      = var.zone
  tags                      = ["jenkins"]
  deletion_protection       = true
  allow_stopping_for_update = true

  boot_disk {
    auto_delete = false
    initialize_params {
      image = "ubuntu-os-cloud/ubuntu-2404-lts-amd64"
      size  = 60
      type  = "pd-balanced"
    }
  }

  network_interface {
    subnetwork = google_compute_subnetwork.main.id
  }

  service_account {
    email  = google_service_account.jenkins.email
    scopes = ["cloud-platform"]
  }

  shielded_instance_config {
    enable_secure_boot          = true
    enable_vtpm                 = true
    enable_integrity_monitoring = true
  }

  metadata = {
    enable-oslogin         = "TRUE"
    block-project-ssh-keys = "TRUE"
  }

  lifecycle {
    # A newer Ubuntu image must not replace the server.
    ignore_changes = [boot_disk[0].initialize_params[0].image]
  }
}

resource "google_iap_tunnel_instance_iam_member" "operator" {
  instance = google_compute_instance.jenkins.name
  zone     = var.zone
  role     = "roles/iap.tunnelResourceAccessor"
  member   = var.operator
}

resource "google_compute_instance_iam_member" "operator" {
  instance_name = google_compute_instance.jenkins.name
  zone          = var.zone
  role          = "roles/compute.osAdminLogin"
  member        = var.operator
}
