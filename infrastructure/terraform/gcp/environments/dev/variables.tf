variable "project_id" {
  description = "Project created by ../../bootstrap"
  type        = string
}

variable "billing_account" {
  description = "Billing account id, for the budget alert"
  type        = string
}

variable "operator" {
  description = "IAM member who administers the platform, for example user:name@example.com"
  type        = string
}

variable "monthly_budget" {
  description = "Alert threshold in the currency of the billing account. It does not stop any spending."
  type        = number
}

variable "region" {
  type    = string
  default = "europe-west1"
}

variable "zone" {
  type    = string
  default = "europe-west1-b"
}

variable "jenkins_machine_type" {
  type    = string
  default = "e2-standard-4"
}

variable "node_machine_type" {
  type    = string
  default = "e2-standard-4"
}

variable "node_count" {
  type    = number
  default = 1
}

variable "namespace" {
  type    = string
  default = "easyshop-gcp"
}
