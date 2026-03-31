# Parte Teórica — Relatório (2–3 páginas)

Aluno:

Curso:

Repositório:

Vídeo (YouTube — não listado): 

## 1) Microserviços e o papel do DevOps em cloud-native

Microservices é um estilo arquitetural onde o sistema é dividido em serviços pequenos, com responsabilidades bem definidas, deployáveis de forma independente e com comunicação via rede. Na prática, isso melhora a autonomia de times e reduz o acoplamento, mas aumenta a complexidade operacional (rede, observabilidade, resiliência, consistência de dados e segurança).

DevOps é o conjunto de práticas, cultura e automação para reduzir o tempo entre uma mudança e sua entrega em produção com qualidade, segurança e feedback contínuo. Em arquiteturas distribuídas, DevOps também cobre padronização de ambientes (containers), automação de deploy (CI/CD), e operação (observabilidade, escalabilidade e resposta a incidentes).

Principais efeitos quando se adota microservices:
- Independência de deploy e escala por serviço.
- Melhor isolamento de falhas (se bem projetado).
- Complexidade distribuída: latência, retries, consistência eventual, tracing, contratos entre serviços.

## 2) Arquitetura distribuída: comunicação e eventos

Há dois padrões principais:
- Síncrono (HTTP/REST): simples para leitura e comandos diretos, mas cria acoplamento temporal.
- Assíncrono (eventos/mensageria): desacopla produtores e consumidores, suporta consistência eventual, mas exige idempotência e observabilidade melhor.

Neste projeto, o fluxo principal usa evento:
- `order.created` é publicado pelo Orders.
- Payments e Inventory consomem `order.created`.
- Payments publica `payment.authorized`.
- Inventory publica `inventory.reserved` ou `inventory.failed`.
- Orders consome `payment.authorized` e `inventory.*` para atualizar o status do pedido.

Esse desenho reduz chamadas em cadeia (Orders não precisa chamar Payments/Inventory diretamente) e permite evoluir consumidores sem mudar o produtor.

## 3) Conteinerização: Docker vs Kubernetes e quando usar

Docker:
- Empacota a aplicação e dependências em imagens imutáveis.
- Facilita rodar localmente e manter paridade de ambiente.
- Com Docker Compose, permite subir múltiplos serviços rapidamente para desenvolvimento.

Kubernetes:
- Orquestra containers em cluster (scheduler, networking, service discovery, scaling).
- Fornece primitives de produção: Deployments, Services, ConfigMaps/Secrets, HPA, probes, rolling updates.
- Padroniza deploy e operação em ambientes maiores.

Resumo:
- Docker resolve build/empacotamento e execução local.
- Kubernetes resolve operação e disponibilidade em produção (cluster).

## 4) Orquestração de containers (fundamentação)

Orquestração é a camada que garante que containers estejam:
- Agendados em nós disponíveis (scheduler).
- Acessíveis por rede/Service Discovery.
- Recriados automaticamente em falhas (self-healing).
- Atualizados sem downtime significativo (estratégia de rollout).
- Configurados sem rebuild de imagem (ConfigMaps/Secrets).
- Dimensionados automaticamente (HPA/VPA) e limitados por recursos (requests/limits).

Kubernetes fornece esses mecanismos com recursos como Deployments, Services, Probes, ConfigMaps/Secrets e controllers (HPA).

## 5) CI/CD em ambientes distribuídos

CI (Continuous Integration):
- build e testes automatizados a cada push/PR
- detecta regressões cedo

CD (Continuous Delivery/Deployment):
- empacota e publica artefatos (imagens)
- aplica manifests no cluster
- usa estratégia de deploy (ex.: rolling update)

Em microserviços, o pipeline precisa lidar com múltiplos serviços, versionamento de imagens e validações consistentes. Um fluxo mínimo e moderno inclui:
- matriz por serviço para testes/typecheck
- build/push das imagens com tags (`v1` e SHA)
- deploy opcional via `kubectl apply` quando kubeconfig está disponível via secret

## 6) Observabilidade (métricas, logs e traces)

Observabilidade não é só log:
- Logs: stdout/stderr (coletado por runtime/cluster)
- Métricas: Prometheus scrape em `/metrics` com labels e histogram de latência HTTP
- Dashboards: Grafana para visualização
- Tracing: OpenTelemetry para correlacionar requisições e eventos entre serviços (via trace-id propagado no gateway e em mensagens)

Por que importa:
- Em sistemas distribuídos, um erro raramente é “um stacktrace só”. Métricas + logs + tracing ajudam a encontrar gargalos e causas raiz.

## 7) Justificativa das decisões arquiteturais do projeto

Tecnologias escolhidas:
- Node.js + TypeScript + Express por simplicidade e rapidez.
- PostgreSQL como banco relacional (tabelas para pedidos, pagamentos e estoque).
- RabbitMQ (exchange topic) para eventos e desacoplamento.
- Prometheus + Grafana (opcional) para mostrar maturidade de observabilidade.

Trade-offs assumidos para manter simples:
- Modelo de dados compartilhado no PostgreSQL (não é o ideal em microservices, mas reduz esforço para o escopo do projeto).
- Sem orquestração de saga completa; status do pedido é atualizado conforme eventos chegam.

## Como gerar o PDF

Opção 1 (Pandoc):

```bash
pandoc docs/theory.md -o docs/theory.pdf
```

