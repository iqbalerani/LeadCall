output "backend_service_name" {
  value = google_cloud_run_v2_service.backend.name
}

output "queue_name" {
  value = google_cloud_tasks_queue.call_queue.name
}

