resource "google_compute_network" "main" {
  name                    = "easyshop"
  auto_create_subnetworks = false
}

resource "google_compute_subnetwork" "main" {
  name                     = "easyshop-${var.region}"
  network                  = google_compute_network.main.id
  region                   = var.region
  ip_cidr_range            = "10.20.0.0/24"
  private_ip_google_access = true

  secondary_ip_range {
    range_name    = "pods"
    ip_cidr_range = "10.24.0.0/16"
  }

  secondary_ip_range {
    range_name    = "services"
    ip_cidr_range = "10.28.0.0/20"
  }
}

# Prometheus reads the build metrics of Jenkins, from the pod range only.
resource "google_compute_firewall" "jenkins_metrics" {
  name          = "easyshop-jenkins-metrics"
  network       = google_compute_network.main.id
  source_ranges = [google_compute_subnetwork.main.secondary_ip_range[0].ip_cidr_range]
  target_tags   = ["jenkins"]

  allow {
    protocol = "tcp"
    ports    = ["9101"]
  }
}

# No machine has a public address. Outbound traffic goes through Cloud NAT.
resource "google_compute_router" "main" {
  name    = "easyshop"
  network = google_compute_network.main.id
  region  = var.region
}

resource "google_compute_router_nat" "main" {
  name                               = "easyshop"
  router                             = google_compute_router.main.name
  region                             = var.region
  nat_ip_allocate_option             = "AUTO_ONLY"
  source_subnetwork_ip_ranges_to_nat = "ALL_SUBNETWORKS_ALL_IP_RANGES"
}

# SSH to Jenkins only through Identity-Aware Proxy. Everything else inbound is denied by default.
resource "google_compute_firewall" "iap_ssh" {
  name          = "easyshop-iap-ssh"
  network       = google_compute_network.main.id
  source_ranges = ["35.235.240.0/20"]
  target_tags   = ["jenkins"]

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }
}

# The operator's SSH tunnel leaves the Jenkins VM here and reaches the pages of the shop, Argo CD and the monitoring.
resource "google_compute_firewall" "portals" {
  name                    = "easyshop-portals"
  network                 = google_compute_network.main.id
  source_service_accounts = [google_service_account.jenkins.email]
  target_service_accounts = [google_service_account.nodes.email]

  allow {
    protocol = "tcp"
    ports    = ["3000", "8080", "9090", "9093"]
  }
}
