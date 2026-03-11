output "backend_service_account_email" {
  value = google_service_account.backend_runtime.email
}

output "frontend_url" {
  value = "https://${var.project_id}.web.app"
}

output "frontend_alt_url" {
  value = "https://${var.project_id}.firebaseapp.com"
}

output "queue_name" {
  value = google_cloud_tasks_queue.call_queue.name
}

output "firestore_database" {
  value = google_firestore_database.database.name
}

output "secret_name" {
  value = google_secret_manager_secret.gemini_key.secret_id
}
