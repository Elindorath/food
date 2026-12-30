locals {
  staging = "${path.module}/.."

  env = {
    APP_DOMAIN                  = var.domain
    APPLE_TEAM_ID               = var.apple_team_id
    IMAGES                      = var.images
    TUNNEL_TOKEN                = data.cloudflare_zero_trust_tunnel_cloudflared_token.staging.token
    ENABLE_IPV6                 = "true"
    TUNNEL_EDGE_IP_VERSION      = var.ipv4 ? "4" : "6"
    MAIL_FROM                   = var.mail_from
    ADMIN_EMAILS                = join(",", var.admin_emails)
    CLOUDFLARE_EMAIL_ACCOUNT_ID = var.cloudflare_account_id
    CLOUDFLARE_EMAIL_API_TOKEN  = var.cloudflare_email_api_token
    POSTGRES_PASSWORD           = random_id.secret["postgres"].b64_url
    APP_MIGRATOR_PASSWORD       = random_id.secret["migrator"].b64_url
    APP_RUNTIME_PASSWORD        = random_id.secret["runtime"].b64_url
    APP_READONLY_PASSWORD       = random_id.secret["readonly"].b64_url
    API_CURSOR_KEYS             = random_id.secret["cursor"].b64_url
    EMAIL_CODE_KEY              = random_id.secret["email_code"].b64_url
  }

  # Everything the server needs from the repository: without IPv4, it cannot clone from GitHub.
  files = {
    "deploy/staging/.env"                = { mode = "0600", content = join("", [for name, value in local.env : "${name}='${value}'\n"]) }
    "deploy/staging/compose.yml"         = { mode = "0644", content = file("${local.staging}/compose.yml") }
    "deploy/staging/Caddyfile"           = { mode = "0644", content = file("${local.staging}/Caddyfile") }
    "deploy/staging/server/update.sh"    = { mode = "0755", content = file("${local.staging}/server/update.sh") }
    "docker/postgres/initdb/01-roles.sh" = { mode = "0755", content = file("${local.staging}/../../docker/postgres/initdb/01-roles.sh") }
  }

  cloud_init = join("\n", ["#cloud-config", yamlencode({
    package_update = true
    packages       = ["docker.io", "docker-compose-v2"]
    # Room for the migrations, which need more memory than the API.
    swap = { filename = "/swapfile", size = "1G" }
    write_files = concat(
      [for path, file in local.files : {
        path        = "/opt/food/${path}"
        permissions = file.mode
        encoding    = "b64"
        content     = base64encode(file.content)
      }],
      [for unit in ["food-update.service", "food-update.timer"] : {
        path     = "/etc/systemd/system/${unit}"
        encoding = "b64"
        content  = filebase64("${local.staging}/server/${unit}")
      }],
    )
    runcmd = ["systemctl daemon-reload", "systemctl enable --now food-update.timer"]
  })])
}

# 32 bytes in base64url, without padding, as `init.sh` makes them.
resource "random_id" "secret" {
  for_each = toset(["postgres", "migrator", "runtime", "readonly", "cursor", "email_code"])

  byte_length = 32
}

resource "scaleway_instance_ip" "ipv6" {
  type = "routed_ipv6"
}

resource "scaleway_instance_ip" "ipv4" {
  count = var.ipv4 ? 1 : 0

  type = "routed_ipv4"
}

# The tunnel only opens outgoing connections.
resource "scaleway_instance_security_group" "staging" {
  name                    = "food-staging"
  inbound_default_policy  = "drop"
  outbound_default_policy = "accept"

  # IPv6 needs it to find the size of the packets.
  inbound_rule {
    action   = "accept"
    protocol = "ICMP"
  }

  dynamic "inbound_rule" {
    for_each = var.ssh_from == null ? [] : [var.ssh_from]

    content {
      action   = "accept"
      protocol = "TCP"
      port     = 22
      ip_range = inbound_rule.value
    }
  }
}

# cloud-init only runs on the first start: a change of its content makes a new server, with an empty database.
resource "terraform_data" "cloud_init" {
  input = sha256(local.cloud_init)
}

resource "scaleway_instance_server" "staging" {
  name              = "food-staging"
  type              = var.server_type
  image             = "ubuntu_noble"
  ip_ids            = concat([scaleway_instance_ip.ipv6.id], scaleway_instance_ip.ipv4[*].id)
  security_group_id = scaleway_instance_security_group.staging.id

  root_volume {
    volume_type           = "sbs_volume"
    size_in_gb            = 10
    delete_on_termination = true
  }

  user_data = {
    cloud-init = local.cloud_init
  }

  lifecycle {
    replace_triggered_by = [terraform_data.cloud_init]
  }
}
