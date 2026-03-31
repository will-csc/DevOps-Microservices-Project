# Parte Prática — Repositório + Relatório (3–6 páginas)

Aluno:

Curso:

Repositório:

Vídeo (YouTube — não listado): 

## Visão geral

Componentes:
- `api-gateway`: única porta de entrada (rotas para Orders/Payments/Inventory)
- `orders-service`: cria pedidos, publica `order.created`, atualiza status com base em eventos
- `payments-service`: consome `order.created`, grava pagamento e publica `payment.authorized`
- `inventory-service`: consome `order.created`, reserva estoque e publica `inventory.reserved`/`inventory.failed`
- PostgreSQL: persistência
- RabbitMQ: event bus (topic exchange `events`)

Estrutura de pastas (alto nível):
- `services/`: código dos serviços + Dockerfiles
- `db/init/`: schema e seed inicial do PostgreSQL
- `k8s/`: manifests Kubernetes (produção mínima)
- `observability/`: configuração do Prometheus (Grafana via compose profile)
- `.github/workflows/`: pipeline CI/CD
- `terraform/`: skeleton de infraestrutura

## Fluxo principal

1. Client chama `POST /orders` (via API Gateway).
2. Orders grava pedido + itens no PostgreSQL.
3. Orders publica `order.created`.
4. Payments consome `order.created` e publica `payment.authorized`.
5. Inventory consome `order.created`:
   - tenta reservar estoque em transação
   - publica `inventory.reserved` ou `inventory.failed`
6. Orders consome `payment.authorized` e `inventory.*` e atualiza status:
   - `COMPLETED` quando pagamento + estoque ok
   - `FAILED` quando estoque falha

Observação importante (consistência eventual):
- Como Payments e Inventory são assíncronos, o status pode ficar temporariamente em `CREATED`, `PAYMENT_AUTHORIZED` ou `INVENTORY_RESERVED` até os eventos chegarem.

## Ambiente Local com Docker Compose

Arquivo: [docker-compose.yml](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/docker-compose.yml)

O Compose cumpre:
- Arquitetura multi-serviço funcional
- Subida com 1 comando (`docker compose up --build`)
- Volumes (PostgreSQL) e variáveis de ambiente por serviço
- Dependência/healthchecks para Postgres e RabbitMQ

### Execução

```bash
docker compose up --build
```

Teste rápido:

```bash
curl -X POST http://localhost:3000/orders ^
  -H "content-type: application/json" ^
  -d "{\"amountCents\": 1999, \"items\": [{\"sku\":\"SKU-RED-TSHIRT\",\"quantity\":1}]}"
```

Depois, consultar:
- `GET /orders/:id`
- `GET /payments/:orderId`
- `GET /reservations/:orderId`

### Redes, volumes e variáveis

- Volume:
  - `postgres_data` mantém o banco persistente no desenvolvimento.
- Variáveis:
  - `DATABASE_URL` e `RABBITMQ_URL` configuram conexão dos serviços.
  - `ORDERS_URL`, `PAYMENTS_URL`, `INVENTORY_URL` configuram o gateway.
- Inicialização de banco:
  - scripts em [db/init](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/db/init) criam tabelas e seed de inventário.

## Conteinerização e versionamento

Cada serviço possui seu próprio Dockerfile (multi-stage) e roda como usuário não-root:
- [services/orders/Dockerfile](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/services/orders/Dockerfile)
- [services/payments/Dockerfile](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/services/payments/Dockerfile)
- [services/inventory/Dockerfile](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/services/inventory/Dockerfile)
- [services/api-gateway/Dockerfile](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/services/api-gateway/Dockerfile)

Versionamento de imagens:
- Local: `orders-service:v1`, `payments-service:v1`, `inventory-service:v1`, `api-gateway:v1`
- CI: tags `v1` + `${{ github.sha }}` para rastreabilidade

Boas práticas aplicadas:
- Multi-stage (build separado do runtime)
- Base `node:20-alpine` (imagem menor)
- `USER node` (não-root)
- `npm prune --omit=dev` no estágio final (dependências mínimas)

Limitações aceitas (escopo):
- Não há SBOM/scan obrigatório; pode ser adicionado como etapa opcional no pipeline.

## Kubernetes — Produção mínima

Arquivo: [all.yaml](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/k8s/all.yaml)

Inclui:
- Deployments + Services
- ConfigMap (URLs do gateway)
- Secret (DATABASE_URL/RABBITMQ_URL)
- Probes (liveness/readiness)
- Resource requests/limits
- HPA (CPU)

Organização:
- Foi mantido um único manifesto (`all.yaml`) para facilitar aplicação em laboratório/avaliação. Em produção real, recomenda-se separar por recurso e usar Kustomize/Helm.

Configuração de probes:
- Cada serviço expõe `/healthz` e `/readyz`, usados como `livenessProbe` e `readinessProbe`.

Segurança (considerações):
- Secrets gerenciados por `Secret` (sem credenciais no código).
- Recomenda-se (e pode ser aplicado por namespace) Pod Security Admission no modo `baseline`/`restricted` para bloquear privilégios elevados e exigir configurações seguras.

Observação:
- O Postgres recebe o schema via ConfigMap (`postgres-init`) para deixar o cluster auto-suficiente no laboratório.

## CI/CD

Arquivo: [pipeline.yml](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/.github/workflows/pipeline.yml)

Etapas:
- test + typecheck por serviço
- build/push de imagens (tags `v1` e `sha`)
- deploy no cluster via `kubectl apply` (opcional, via `KUBE_CONFIG_DATA`)

Uso correto de secrets:
- Docker Hub: `DOCKER_USER` e `DOCKER_PASSWORD`
- Cluster: `KUBE_CONFIG_DATA` (base64 do kubeconfig)

Validações:
- `npm test` (inclui build e testes unitários)
- `npm run typecheck`

Melhorias opcionais:
- lint (ESLint) e scan (Trivy/Snyk) como etapas adicionais do pipeline.

## Observabilidade, deploy e escala

Logs:
- Todos os serviços escrevem logs em stdout, padrão recomendado para containers.

Métricas:
- Endpoint `/metrics` em todos os serviços (Prometheus).
- Prometheus/Grafana opcionais via Docker Compose profile.

Tracing (estratégia):
- Proposta: instrumentar HTTP e mensageria com OpenTelemetry.
- Propagar `traceparent`/`x-request-id` do gateway até os eventos em RabbitMQ (metadados da mensagem) para correlacionar ponta a ponta.

Estratégia de deploy:
- Rolling Update (nativo do Kubernetes, baixa complexidade e reduz downtime).

Escalabilidade:
- HPA baseado em CPU para `api-gateway` e `orders` (exige metrics-server).

## Como gerar o PDF

Opção 1 (Pandoc):

```bash
pandoc docs/practical.md -o docs/practical.pdf
```
