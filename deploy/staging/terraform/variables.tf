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
  description = "Scaleway zone. STARDUST1-S exists in fr-par-1, nl-ams-1 and pl-waw-2, when in stock."
  type        = string
  default     = "fr-par-1"
}

variable "server_type" {
  description = "Type of the server. 1 GB of memory is enough, as the images are built elsewhere."
  type        = string
  default     = "STARDUST1-S"
}

variable "ipv4" {
  description = "Adds an IPv4 address, billed more than the server itself."
  type        = bool
  default     = false
}

variable "ssh_from" {
  description = "Range of addresses that may open an SSH session, such as 2001:db8::/64. Null closes the port."
  type        = string
  default     = null
}
