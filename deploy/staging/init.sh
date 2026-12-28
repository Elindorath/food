#!/bin/sh
# Writes `.env` with new secrets, once: `./init.sh food.example.com`.
set -eu
cd "$(dirname "$0")"

domain=${1:?Usage: ./init.sh <domain>}

if [ -e .env ]; then
  echo '.env already exists: its secrets are those of the database, and are kept.' >&2
  exit 1
fi

# 32 random bytes in base64url, without padding.
secret() {
  openssl rand -base64 32 | tr '+/' '-_' | tr -d '=\n'
}

umask 077
while IFS= read -r line; do
  case $line in
    APP_DOMAIN=) echo "APP_DOMAIN=$domain" ;;
    *_PASSWORD= | API_CURSOR_KEYS= | EMAIL_CODE_KEY=) echo "$line$(secret)" ;;
    *) echo "$line" ;;
  esac
done < .env.example > .env

echo 'Written: .env. Fill in TUNNEL_TOKEN, MAIL_FROM and the settings of the email service.'
