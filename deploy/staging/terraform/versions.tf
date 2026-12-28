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
    scaleway = {
      source  = "scaleway/scaleway"
      version = "~> 2.88"
    }
  }
}

# Reads SCW_ACCESS_KEY, SCW_SECRET_KEY and SCW_DEFAULT_PROJECT_ID.
provider "scaleway" {
  zone = var.zone
}

# Reads CLOUDFLARE_API_TOKEN.
provider "cloudflare" {}
