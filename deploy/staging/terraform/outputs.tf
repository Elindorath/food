output "url" {
  description = "Address of the test environment, a few minutes after the server starts."
  value       = "https://${var.domain}"
}

output "ssh" {
  description = "Address of the server, reachable from `ssh_from` only."
  value       = "root@${scaleway_instance_ip.ipv6.address}"
}
