terraform {
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

resource "google_secret_manager_secret" "gemini_key" {
  secret_id = var.secret_name
  replication {
    auto {}
  }
}

resource "google_cloud_tasks_queue" "call_queue" {
  name     = var.queue_name
  location = var.region

  rate_limits {
    max_dispatches_per_second = 5
  }
}

resource "google_firestore_database" "database" {
  project     = var.project_id
  name        = var.firestore_database
  location_id = var.region
  type        = "FIRESTORE_NATIVE"
}

resource "google_service_account" "backend_runtime" {
  account_id   = var.backend_service_account_id
  display_name = "LeadCall backend runtime"
}

resource "google_project_iam_member" "backend_firestore_user" {
  project = var.project_id
  role    = "roles/datastore.user"
  member  = "serviceAccount:${google_service_account.backend_runtime.email}"
}

resource "google_project_iam_member" "backend_cloudtasks_enqueuer" {
  project = var.project_id
  role    = "roles/cloudtasks.enqueuer"
  member  = "serviceAccount:${google_service_account.backend_runtime.email}"
}

resource "google_secret_manager_secret_iam_member" "backend_secret_accessor" {
  project   = var.project_id
  secret_id = google_secret_manager_secret.gemini_key.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.backend_runtime.email}"
}
