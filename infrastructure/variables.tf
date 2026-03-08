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

variable "backend_url" {
  type    = string
  default = "https://leadcall-backend-xxxxx-uc.a.run.app"
}

