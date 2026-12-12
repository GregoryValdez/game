#!/bin/bash
# EC2 launch template user data: runs the full game catalog stack
# (Postgres + Flask API + React/nginx frontend) on Amazon Linux 2023.
# Logs: /var/log/cloud-init-output.log
set -euxo pipefail

# Install and start Docker
dnf install -y docker
systemctl enable --now docker
usermod -a -G docker ec2-user

# Public address of this instance (IMDSv2), used for the backend's CORS setting
TOKEN=$(curl -s -X PUT http://169.254.169.254/latest/api/token -H "X-aws-ec2-metadata-token-ttl-seconds: 300")
PUBLIC_IP=$(curl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/public-ipv4)

# Shared network so containers can reach each other by name (db, backend)
docker network create app-net

# Database: random password, data kept in the pgdata volume, not exposed to the internet
DB_PASSWORD=$(openssl rand -hex 16)
docker run -d --name db --network app-net --restart unless-stopped \
  -e POSTGRES_DB=game_catalog -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD="$DB_PASSWORD" \
  -v pgdata:/var/lib/postgresql/data \
  postgres:16-alpine

until docker exec db pg_isready -U postgres -d game_catalog; do sleep 2; done

# Backend: only reachable through the frontend's /api proxy, so no published port
docker run -d --name backend --network app-net --restart unless-stopped \
  -e DATABASE_URL="postgresql://postgres:${DB_PASSWORD}@db:5432/game_catalog" \
  -e FRONTEND_ORIGIN="http://${PUBLIC_IP}" \
  -e AWS_REGION=us-west-2 \
  mikeyv1/week3-backend:v1

# Frontend: serves the app on port 80 and forwards /api/ to the backend
docker run -d --name frontend --network app-net --restart unless-stopped -p 80:80 \
  mikeyv1/week3-frontend:v3

docker ps
