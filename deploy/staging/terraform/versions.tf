terraform {
  required_version = ">= 1.9"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.8"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.9"
    }
    upcloud = {
      source  = "UpCloudLtd/upcloud"
      version = "~> 5.51"
    }
  }
}

# Reads UPCLOUD_TOKEN.
provider "upcloud" {}

# Reads CLOUDFLARE_API_TOKEN.
provider "cloudflare" {}
