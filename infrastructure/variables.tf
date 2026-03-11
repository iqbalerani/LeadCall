variable "project_id" {
  type = string
}

variable "region" {
  type    = string
  default = "us-central1"
}

variable "queue_name" {
  type    = string
  default = "leadcall-queue"
}

variable "firestore_database" {
  type    = string
  default = "(default)"
}

variable "secret_name" {
  type    = string
  default = "gemini-api-key"
}

variable "backend_service_account_id" {
  type    = string
  default = "leadcall-backend-sa"
}
