variable "domain" {
  description = "Domain of the test environment, a direct subdomain of the Cloudflare zone: food.example.com."
  type        = string
}

variable "cloudflare_account_id" {
  description = "Cloudflare account that holds the tunnel and sends the emails."
  type        = string
}

variable "cloudflare_zone_id" {
  description = "Cloudflare zone of the domain."
  type        = string
}

variable "cloudflare_email_api_token" {
  description = "Cloudflare token that may only send emails. It is written on the server."
  type        = string
  sensitive   = true
}

variable "mail_from" {
  description = "Sender of the codes, on a domain that Cloudflare Email Service may send for: Food <food@example.com>."
  type        = string
}

variable "images" {
  description = "Prefix of the images on Docker Hub, as published by .github/workflows/images.yml: <user>/food."
  type        = string
}

variable "apple_team_id" {
  description = "Team of the Apple Developer Program, for the passkeys of the iOS app. Empty for the web version alone."
  type        = string
  default     = ""
}

variable "zone" {
  description = "UpCloud zone, such as de-fra1, nl-ams1 or fi-hel1."
  type        = string
  default     = "de-fra1"
}

variable "server_plan" {
  description = "Plan of the server, its IPv4 address included. 1 GB of memory is enough, as the images are built elsewhere."
  type        = string
  default     = "DEV-1xCPU-1GB-10GB"
}

variable "disk_size" {
  description = "Size of the disk in GB, the one included in the plan."
  type        = number
  default     = 10
}

variable "ssh_public_key" {
  description = "Public key that may open an SSH session as root. Null for no access."
  type        = string
  default     = null
}
