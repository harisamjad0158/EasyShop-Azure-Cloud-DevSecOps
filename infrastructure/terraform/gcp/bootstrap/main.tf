# Run once: a dedicated project, its APIs and the state bucket.
# This root keeps local state, because the bucket does not exist yet.
terraform {
  required_version = ">= 1.8.0, < 2.0.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.0"
    }
  }
}

provider "google" {}

variable "project_id" {
  description = "Globally unique id of the new project"
  type        = string
}

variable "org_id" {
  description = "Organization that owns the project"
  type        = string
}

variable "billing_account" {
  description = "Billing account id, XXXXXX-XXXXXX-XXXXXX"
  type        = string
}

variable "region" {
  type    = string
  default = "europe-west1"
}

resource "google_project" "easyshop" {
  name                = "EasyShop"
  project_id          = var.project_id
  org_id              = var.org_id
  billing_account     = var.billing_account
  auto_create_network = false
  deletion_policy     = "PREVENT"
}

resource "google_project_service" "api" {
  for_each = toset([
    "artifactregistry.googleapis.com",
    "billingbudgets.googleapis.com",
    "cloudresourcemanager.googleapis.com",
    "compute.googleapis.com",
    "container.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "iap.googleapis.com",
    "logging.googleapis.com",
    "monitoring.googleapis.com",
    "oslogin.googleapis.com",
    "secretmanager.googleapis.com",
    "storage.googleapis.com",
  ])

  project            = google_project.easyshop.project_id
  service            = each.key
  disable_on_destroy = false
}

# The GCS backend locks the state by itself.
resource "google_storage_bucket" "state" {
  project                     = google_project.easyshop.project_id
  name                        = "${var.project_id}-tfstate"
  location                    = var.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  versioning {
    enabled = true
  }

  lifecycle_rule {
    condition {
      num_newer_versions = 20
      with_state         = "ARCHIVED"
    }
    action {
      type = "Delete"
    }
  }

  lifecycle {
    prevent_destroy = true
  }

  depends_on = [google_project_service.api]
}

output "state_bucket" {
  value = google_storage_bucket.state.name
}
