# Sends mail only. It is not a spending limit.
resource "google_billing_budget" "monthly" {
  billing_account = var.billing_account
  display_name    = "easyshop-dev"

  budget_filter {
    projects = ["projects/${data.google_project.this.number}"]
  }

  amount {
    specified_amount {
      units = tostring(var.monthly_budget)
    }
  }

  dynamic "threshold_rules" {
    for_each = [0.25, 0.5, 0.75, 1]
    content {
      threshold_percent = threshold_rules.value
    }
  }
}
