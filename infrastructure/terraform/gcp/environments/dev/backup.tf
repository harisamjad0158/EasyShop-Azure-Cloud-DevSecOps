# Daily snapshots of the MongoDB disk, kept for seven days. They also run while the platform is paused.
variable "mongodb_disk" {
  description = "Name of the disk behind the claim data-mongodb-0. Empty until the database exists."
  type        = string
  default     = ""
}

resource "google_compute_resource_policy" "mongodb_backup" {
  name   = "easyshop-mongodb-daily"
  region = var.region

  snapshot_schedule_policy {
    schedule {
      daily_schedule {
        days_in_cycle = 1
        start_time    = "02:00"
      }
    }
    retention_policy {
      max_retention_days    = 7
      on_source_disk_delete = "KEEP_AUTO_SNAPSHOTS"
    }
    snapshot_properties {
      storage_locations = [var.region]
    }
  }
}

resource "google_compute_disk_resource_policy_attachment" "mongodb_backup" {
  count = var.mongodb_disk == "" ? 0 : 1
  name  = google_compute_resource_policy.mongodb_backup.name
  disk  = var.mongodb_disk
  zone  = var.zone
}
