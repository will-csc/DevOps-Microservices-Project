# Roteiro do vídeo pitch (até 4 minutos)

Aluno:

Link do repositório:

Link do vídeo (YouTube — não listado): 

## Objetivo do vídeo

Demonstrar:
- Visão geral da arquitetura
- Ambiente rodando (local com Docker Compose; Kubernetes pode ser demonstrado com manifests e/ou apply)
- Decisões técnicas (containers, Kubernetes, CI/CD)
- Estratégia de deploy, observabilidade e escalabilidade

## Pré-setup (antes de gravar)

Tenha aberto:
- Repositório no editor (README + pasta `services/` + `docker-compose.yml`)
- `k8s/all.yaml` e `.github/workflows/pipeline.yml`
- Docker Desktop
- Navegador pronto em abas:
  - http://localhost:3000/healthz
  - http://localhost:15672 (RabbitMQ UI)
  - (opcional) http://localhost:9090 e http://localhost:3004

## Roteiro com falas e telas (4 minutos)

### 0:00–0:20 — Abertura + objetivo

Fala:
“Olá, eu sou <NOME>. Neste vídeo vou apresentar um projeto de microserviços com foco em práticas modernas de DevOps: Docker Compose no local, Kubernetes para produção mínima, pipeline CI/CD com GitHub Actions, observabilidade com Prometheus/Grafana e estratégia de escala com HPA.”

Tela:
- README (topo) com o diagrama Mermaid ou o arquivo draw.io.

### 0:20–0:55 — Arquitetura + fluxo de eventos

Fala:
“A arquitetura tem um API Gateway como ponto único de entrada e três serviços: Orders, Payments e Inventory. A persistência é feita em PostgreSQL e a comunicação assíncrona ocorre via RabbitMQ com um topic exchange.”

“O fluxo principal é orientado a eventos: o Orders publica `order.created`. Payments e Inventory consomem esse evento. Payments publica `payment.authorized` e Inventory publica `inventory.reserved` ou `inventory.failed`. O Orders consome esses eventos para atualizar o status do pedido. Isso reduz acoplamento temporal e facilita evolução dos serviços.”

Tela:
- Diagrama (Mermaid no README) + mencionar os tópicos `order.created`, `payment.authorized`, `inventory.*`.

### 0:55–1:45 — Demo local (Docker Compose)

Fala:
“Localmente tudo sobe com um único comando via Docker Compose, incluindo banco e mensageria. Eu vou iniciar e validar health checks.”

Tela (terminal):
- Rodar:
  - `docker compose up --build`

Tela (browser):
- Abrir `http://localhost:3000/healthz` (gateway)
- (opcional) abrir `http://localhost:15672` e mostrar queues/exchange

Fala:
“Agora vou criar um pedido passando um SKU de teste e consultar o status.”

Tela (terminal):
- Rodar o curl do README para criar o pedido.
- Copiar o `order.id` da resposta.
- Rodar:
  - `curl http://localhost:3000/orders/<ORDER_ID>`
  - (opcional) `curl http://localhost:3000/payments/<ORDER_ID>`
  - (opcional) `curl http://localhost:3000/reservations/<ORDER_ID>`

Fala:
“Como a comunicação é assíncrona, o status pode mudar em poucos instantes conforme os eventos chegam.”

### 1:45–2:30 — Dockerfiles (boas práticas)

Fala:
“Cada serviço tem Dockerfile próprio usando multi-stage build: um estágio para compilar TypeScript e outro enxuto para runtime. As imagens usam base Alpine e rodam como usuário não-root, reduzindo superfície de ataque. No pipeline as imagens são versionadas com tag `v1` e também com o SHA do commit para rastreabilidade.”

Tela:
- Abrir um Dockerfile (ex.: `services/orders/Dockerfile`) e apontar:
  - multi-stage
  - `npm prune --omit=dev`
  - `USER node`

### 2:30–3:15 — Kubernetes (produção mínima)

Fala:
“Para simular produção, temos manifests Kubernetes com Deployments, Services, ConfigMaps e Secrets. Também configurei readiness e liveness probes e limites de recursos. A estratégia de deploy escolhida foi Rolling Update por ser nativa, simples e reduzir downtime.”

Tela:
- Abrir `k8s/all.yaml` e mostrar:
  - Deployments + Services
  - `ConfigMap`/`Secret`
  - probes `/healthz` e `/readyz`
  - HPA por CPU

Fala (segurança):
“Em segurança, além de não rodar como root nas imagens e usar Secrets, a recomendação é aplicar Pod Security Admission no namespace em modo baseline/restricted, bloqueando permissões elevadas.”

### 3:15–3:45 — CI/CD + observabilidade + escala

Fala:
“O CI/CD está em GitHub Actions. Ele roda testes e typecheck por serviço, depois faz build e push das imagens para o Docker Hub usando secrets e opcionalmente aplica os manifests no cluster via kubeconfig também em secret.”

Tela:
- Abrir `.github/workflows/pipeline.yml` e apontar:
  - jobs de test
  - build/push
  - deploy opcional

Fala (observabilidade e tracing):
“Em observabilidade, os serviços expõem métricas em `/metrics` para Prometheus e logs em stdout. Como estratégia de tracing distribuído, a proposta é instrumentar com OpenTelemetry e propagar trace-id do gateway até os eventos em RabbitMQ.”

Tela:
- Mostrar `GET /metrics` (pode ser no browser) e/ou prometheus.yml.

### 3:45–4:00 — Encerramento

Fala:
“Esse projeto demonstra o fluxo completo: containerização, execução local com Compose, orquestração com Kubernetes, CI/CD e base de observabilidade e escalabilidade. Obrigado!”

Tela:
- README com links principais (repo, docs, etc.).

## Checklist de gravação (rápido)

- [ ] Mostrar o diagrama e explicar o fluxo `order.created` → Payments/Inventory → eventos de retorno
- [ ] Rodar `docker compose up --build`
- [ ] Validar `/healthz`
- [ ] Criar pedido via `POST /orders` e consultar `GET /orders/:id`
- [ ] Mostrar um Dockerfile (multi-stage + non-root)
- [ ] Mostrar `k8s/all.yaml` (probes, configmap/secret, HPA, rolling)
- [ ] Mostrar `.github/workflows/pipeline.yml` (test → build/push → deploy)
- [ ] Mencionar observabilidade (logs/metrics) e tracing (OpenTelemetry)

