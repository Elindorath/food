output "url" {
  description = "Address of the test environment, a few minutes after the server starts."
  value       = "https://${var.domain}"
}

output "ssh" {
  description = "Address of the server, for the holder of `ssh_public_key`."
  value       = "root@${upcloud_server.staging.network_interface[0].ip_address}"
}
