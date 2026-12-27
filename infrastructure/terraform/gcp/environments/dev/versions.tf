terraform {
  required_version = ">= 1.8.0, < 2.0.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.0"
    }
  }

  # terraform init -backend-config=backend.hcl
  backend "gcs" {
    prefix = "easyshop/dev"
  }
}

provider "google" {
  project               = var.project_id
  region                = var.region
  zone                  = var.zone
  billing_project       = var.project_id
  user_project_override = true
  default_labels = {
    project     = "easyshop"
    environment = "dev"
    managed-by  = "terraform"
  }
}
