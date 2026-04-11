# Guia de Validação e Testes

Este guia mostra, passo a passo, como validar se o projeto está funcionando corretamente no ambiente local.

## 1. Pré-requisitos

Você precisa ter instalado:

- Docker Desktop
- Node.js 20+
- npm
- curl (opcional)

## 2. Subir todo o ambiente local

Na raiz do projeto, execute:

```bash
docker compose up --build
```

Se o Docker Desktop retornar erro parecido com:

```txt
unable to get image 'api-gateway:v1' ... 500 Internal Server Error
```

faça nesta ordem:

1. Atualize para a versão mais recente do projeto.
2. Feche e reabra o Docker Desktop.
3. Rode:

```bash
docker compose down --remove-orphans
docker system prune -f
docker compose build --no-cache
docker compose up
```

Se ainda assim o problema continuar, reinicie o Docker Desktop e confirme que o engine Linux está ativo.

Se tudo subir corretamente, os serviços principais ficarão disponíveis em:

- API Gateway: http://localhost:3000
- Orders: http://localhost:3001
- Payments: http://localhost:3002
- Inventory: http://localhost:3003
- PostgreSQL: localhost:5432
- RabbitMQ UI: http://localhost:15672

Credenciais padrão:

- PostgreSQL
  - usuário: `app`
  - senha: `app`
  - database: `app`
- RabbitMQ
  - usuário: `app`
  - senha: `app`

## 3. Validar health checks

Abra no navegador ou use curl:

```bash
curl http://localhost:3000/healthz
curl http://localhost:3001/healthz
curl http://localhost:3002/healthz
curl http://localhost:3003/healthz
```

Resultado esperado:

```json
{"ok":true}
```

Também é possível validar readiness:

```bash
curl http://localhost:3000/readyz
curl http://localhost:3001/readyz
curl http://localhost:3002/readyz
curl http://localhost:3003/readyz
```

## 4. Criar um pedido

### PowerShell

```powershell
curl.exe -X POST http://localhost:3000/orders `
  -H "content-type: application/json" `
  -d "{\"amountCents\":1999,\"items\":[{\"sku\":\"SKU-RED-TSHIRT\",\"quantity\":1}]}"
```

### Bash

```bash
curl -X POST http://localhost:3000/orders \
  -H "content-type: application/json" \
  -d '{"amountCents":1999,"items":[{"sku":"SKU-RED-TSHIRT","quantity":1}]}'
```

Resultado esperado:

- status HTTP `201`
- retorno com `order.id`
- retorno com `requestId`

## 5. Consultar o pedido criado

Substitua `<ORDER_ID>` pelo id retornado no passo anterior.

```bash
curl http://localhost:3000/orders/<ORDER_ID>
```

Status esperados ao longo do fluxo:

- `CREATED`
- `PAYMENT_AUTHORIZED`
- `INVENTORY_RESERVED`
- `COMPLETED`

Se houver falha de estoque, o pedido pode terminar como:

- `FAILED`

## 6. Validar pagamentos e reservas

### Consultar pagamento

```bash
curl http://localhost:3000/payments/<ORDER_ID>
```

Resultado esperado:

- status `AUTHORIZED`

### Consultar reservas de estoque

```bash
curl http://localhost:3000/reservations/<ORDER_ID>
```

Resultado esperado:

- lista de reservas associadas ao pedido

### Consultar um SKU específico

```bash
curl http://localhost:3000/inventory/SKU-RED-TSHIRT
```

Resultado esperado:

- quantidade reduzida após a criação do pedido

## 7. Validar RabbitMQ

Abra:

- http://localhost:15672

Login:

- usuário: `app`
- senha: `app`

Verifique:

- exchange `events`
- filas dos serviços
- mensagens consumidas sem acúmulo anormal

## 8. Validar métricas

Cada serviço expõe `/metrics`.

```bash
curl http://localhost:3000/metrics
curl http://localhost:3001/metrics
curl http://localhost:3002/metrics
curl http://localhost:3003/metrics
```

Resultado esperado:

- saída no formato Prometheus
- métricas como latência HTTP e métricas padrão do processo

## 9. Subir observabilidade opcional

```bash
docker compose --profile observability up --build
```

Depois acesse:

- Prometheus: http://localhost:9090
- Grafana: http://localhost:3004

Credenciais do Grafana:

- usuário: `admin`
- senha: `admin`

## 10. Rodar testes unitários e typecheck

### Orders

```bash
npm --prefix services/orders test
npm --prefix services/orders run typecheck
```

### Payments

```bash
npm --prefix services/payments test
npm --prefix services/payments run typecheck
```

### Inventory

```bash
npm --prefix services/inventory test
npm --prefix services/inventory run typecheck
```

### API Gateway

```bash
npm --prefix services/api-gateway test
npm --prefix services/api-gateway run typecheck
```

## 11. Teste completo sugerido

Sequência recomendada para validar tudo:

1. Rodar `docker compose up --build`
2. Validar `/healthz`
3. Criar um pedido
4. Consultar `/orders/<ORDER_ID>`
5. Consultar `/payments/<ORDER_ID>`
6. Consultar `/reservations/<ORDER_ID>`
7. Consultar `/inventory/SKU-RED-TSHIRT`
8. Validar `/metrics`
9. Rodar testes e typecheck de todos os serviços

Se todos esses passos funcionarem, o projeto está operacional no ambiente local.

## 12. Encerrar o ambiente

Parar containers:

```bash
docker compose down
```

Parar e remover volumes:

```bash
docker compose down -v
```

## 13. Problemas comuns

### Porta ocupada

Se alguma porta já estiver em uso, finalize o processo que está usando a porta ou ajuste o mapeamento no [docker-compose.yml](file:///c:/Users/WILLIAM/Documents/DevOps%20Project/docker-compose.yml).

### Banco não sobe

Verifique logs:

```bash
docker compose logs postgres
```

### RabbitMQ não responde

Verifique logs:

```bash
docker compose logs rabbitmq
```

### Serviço não conecta no banco ou broker

Verifique logs do serviço:

```bash
docker compose logs orders
docker compose logs payments
docker compose logs inventory
docker compose logs api-gateway
```
