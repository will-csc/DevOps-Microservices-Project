# DevOps Microservices Project

This repository contains a simple microservices system designed to demonstrate end-to-end DevOps practices: Docker Compose for local development, Kubernetes manifests for a production-like setup, CI/CD with GitHub Actions, basic observability (Prometheus/Grafana), and a Terraform skeleton.

## Deliverables

- Video pitch (YouTube, unlisted): <PASTE_LINK_HERE>
- Theory report source: [docs/theory.md](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/docs/theory.md)
- Practical report source: [docs/practical.md](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/docs/practical.md)
- Video script: [docs/video_script.md](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/docs/video_script.md)

## Architecture

Draw.io diagram: [architecture.drawio](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/architecture.drawio)

```mermaid
flowchart LR
  Client[Client] --> GW[API Gateway]
  GW --> ORD[Orders Service]
  GW --> PAY[Payments Service]
  GW --> INV[Inventory Service]
  ORD --> DB[(PostgreSQL)]
  PAY --> DB
  INV --> DB
  ORD <--> MQ[(RabbitMQ topic exchange: events)]
  PAY <--> MQ
  INV <--> MQ

  ORD -- order.created --> MQ
  MQ -- order.created --> PAY
  MQ -- order.created --> INV
  PAY -- payment.authorized --> MQ
  INV -- inventory.reserved / inventory.failed --> MQ
  MQ -- payment.authorized / inventory.* --> ORD
```

### Event flow (minimal)

- `order.created` (OrderCreated) → triggers Payments + Inventory
- `payment.authorized` (PaymentAuthorized)
- `inventory.reserved` (InventoryReserved)
- `inventory.failed` (InventoryFailed)

## Tutorial (Local / Docker Compose) — step by step

### Prerequisites

- Docker Desktop (or Docker Engine with Compose)
- `curl` (optional, for quick API calls)

### 0) Clone and enter the repo

```bash
git clone <YOUR_REPO_URL>
cd <YOUR_REPO_FOLDER>
```

### 1) (Optional) Set passwords via environment variables

By default, the project uses `app` for PostgreSQL and RabbitMQ passwords. You can override them:

PowerShell:

```powershell
$env:POSTGRES_PASSWORD="app"
$env:RABBITMQ_PASSWORD="app"
```

Bash:

```bash
export POSTGRES_PASSWORD=app
export RABBITMQ_PASSWORD=app
```

### 2) Start everything (one command)

```bash
docker compose up --build
```

Wait until you see logs like:
- `api-gateway listening on :3000`
- `orders-service listening on :3001`
- `payments-service listening on :3002`
- `inventory-service listening on :3003`

### 3) Verify services are up

Open:
- API Gateway: http://localhost:3000/healthz
- Orders: http://localhost:3001/healthz
- Payments: http://localhost:3002/healthz
- Inventory: http://localhost:3003/healthz

Local URLs:
- API Gateway: http://localhost:3000
- PostgreSQL: localhost:5432 (user: `app`, password: `app`, db: `app`)
- RabbitMQ UI: http://localhost:15672 (user: `app`, password: `app`)

### 4) Create an order (through the Gateway)

PowerShell:

```powershell
curl.exe -X POST http://localhost:3000/orders `
  -H "content-type: application/json" `
  -d "{\"amountCents\":1999,\"items\":[{\"sku\":\"SKU-RED-TSHIRT\",\"quantity\":1}]}"
```

Bash:

```bash
curl -X POST http://localhost:3000/orders \
  -H "content-type: application/json" \
  -d '{"amountCents":1999,"items":[{"sku":"SKU-RED-TSHIRT","quantity":1}]}'
```

The response contains the `order.id`. Use it to query the system.

### 5) Query order status and related data

- Get order:
  - `GET http://localhost:3000/orders/:id`
- Get payment by orderId:
  - `GET http://localhost:3000/payments/:orderId`
- Get inventory for a SKU:
  - `GET http://localhost:3000/inventory/:sku`
- Get reservations for an order:
  - `GET http://localhost:3000/reservations/:orderId`

### 6) Health/ready/metrics

All services expose:
- `GET /healthz` (liveness)
- `GET /readyz` (readiness)
- `GET /metrics` (Prometheus format)

### 7) Stop and clean up

Stop containers:

```bash
docker compose down
```

Remove volumes (this deletes the Postgres data volume and starts fresh next time):

```bash
docker compose down -v
```

## Observability (optional)

Start Prometheus + Grafana:

```bash
docker compose --profile observability up --build
```

- Prometheus: http://localhost:9090
- Grafana: http://localhost:3004 (admin/admin)

Prometheus scrapes each service on `/metrics`. The configuration is in [prometheus.yml](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/observability/prometheus.yml).

## Tutorial (Kubernetes: Kind/Minikube)

### 1) Apply manifests

```bash
kubectl apply -f k8s/all.yaml
```

### 2) Configure images

Update image names in [all.yaml](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/k8s/all.yaml) (`yourdockerhubuser/*`) to point to your Docker Hub account (or your registry).

### 3) Configure secrets

In [all.yaml](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/k8s/all.yaml), replace `REPLACE_ME` with real values for:
- PostgreSQL password in `DATABASE_URL`
- RabbitMQ password in `RABBITMQ_URL` and `RABBITMQ_DEFAULT_PASS`

### 4) Access the gateway

The `api-gateway` Service is `NodePort`.

- Minikube:
  - `minikube service -n devops-project api-gateway --url`

## CI/CD (GitHub Actions)

Pipeline file: [pipeline.yml](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/.github/workflows/pipeline.yml)

What it does:
- Run tests + TypeScript typecheck for each service
- Build and push Docker images to Docker Hub with tags `v1` and `sha`
- Deploy to Kubernetes (optional) if `KUBE_CONFIG_DATA` is present

Required GitHub Secrets:
- `DOCKER_USER`
- `DOCKER_PASSWORD`
- `KUBE_CONFIG_DATA` (base64 kubeconfig; optional if you want auto-deploy)

## Deployment strategy

Rolling Update:
- Kubernetes-native
- reduces downtime without extra infra (good fit for a simple reference project)

## Scaling

HPA:
- `api-gateway-hpa` and `orders-hpa` scale based on CPU (requires `metrics-server` in the cluster)

## Security (baseline)

- Non-root containers (`USER node` in Dockerfiles)
- No secrets hardcoded in code (configuration via env vars / Kubernetes Secrets)
- Liveness/readiness probes and resource requests/limits in Kubernetes

## Folder structure

```
.
├─ services/
│  ├─ api-gateway/         # single entry point, reverse proxy to services
│  ├─ orders/              # creates orders, publishes/consumes events, updates status
│  ├─ payments/            # consumes OrderCreated, writes payment, publishes PaymentAuthorized
│  └─ inventory/           # consumes OrderCreated, reserves stock, publishes reserved/failed
├─ db/
│  └─ init/                # PostgreSQL init scripts (schema + seed)
├─ k8s/                    # Kubernetes manifests (Deployments/Services/ConfigMaps/Secrets/HPA)
├─ observability/          # Prometheus config (Grafana via docker-compose profile)
├─ terraform/              # Terraform skeleton (provider + minimal resource)
└─ .github/workflows/      # CI/CD pipeline
```
