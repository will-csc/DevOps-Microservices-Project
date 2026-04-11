import express from "express";
import { createPool, withClient } from "./db";
import { readEnv } from "./env";
import { EventBus } from "./eventBus";
import { metricsHandler, metricsMiddleware } from "./metrics";

async function main() {
  const env = readEnv();
  const pool = createPool(env.databaseUrl);
  const eventBus = new EventBus(env.rabbitmqUrl);
  await eventBus.connect();

  await eventBus.subscribe({
    queueName: "payments-service",
    bindings: ["order.created"],
    onMessage: async (_routingKey, payload) => {
      if (!payload || typeof payload !== "object") return;
      const anyPayload = payload as Record<string, unknown>;
      const orderId = anyPayload.orderId;
      const requestId = anyPayload.requestId;
      if (typeof orderId !== "string") return;

      await withClient(pool, async (client) => {
        await client.query(
          "INSERT INTO payments (order_id, status) VALUES ($1, $2) ON CONFLICT (order_id) DO NOTHING",
          [orderId, "AUTHORIZED"]
        );
      });

      await eventBus.publish({
        routingKey: "payment.authorized",
        payload: {
          eventName: "PaymentAuthorized",
          orderId,
          requestId: typeof requestId === "string" ? requestId : undefined
        }
      });
    }
  });

  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "256kb" }));
  app.use(metricsMiddleware);

  app.get("/", async (_req, res) => {
    const count = await pool.query<{ count: string }>("SELECT COUNT(*)::text AS count FROM payments");
    res.status(200).json({
      service: "payments",
      ok: true,
      endpoints: {
        listPayments: "/payments",
        getPaymentByOrderId: "/payments/:orderId",
        health: "/healthz",
        ready: "/readyz",
        metrics: "/metrics"
      },
      counts: {
        payments: Number(count.rows[0].count)
      }
    });
  });

  app.get("/healthz", (_req, res) => res.status(200).json({ ok: true }));

  app.get("/readyz", async (_req, res) => {
    try {
      await pool.query("SELECT 1");
      res.status(200).json({ ready: true });
    } catch (err) {
      res.status(503).json({ ready: false });
    }
  });

  app.get("/metrics", metricsHandler);

  app.get("/payments", async (_req, res) => {
    const result = await pool.query<{ id: string; order_id: string; status: string; created_at: string }>(
      "SELECT id, order_id, status, created_at FROM payments ORDER BY created_at ASC"
    );
    res.status(200).json({
      total: result.rows.length,
      payments: result.rows.map((payment) => ({
        id: payment.id,
        orderId: payment.order_id,
        status: payment.status,
        createdAt: payment.created_at
      }))
    });
  });

  app.get("/payments/:orderId", async (req, res) => {
    const orderId = req.params.orderId;
    const result = await pool.query<{ order_id: string; status: string; created_at: string }>(
      "SELECT order_id, status, created_at FROM payments WHERE order_id = $1",
      [orderId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: "Payment not found" });
      return;
    }
    res.status(200).json({
      orderId: result.rows[0].order_id,
      status: result.rows[0].status,
      createdAt: result.rows[0].created_at
    });
  });

  const server = app.listen(env.port, () => {
    process.stdout.write(`payments-service listening on :${env.port}\n`);
  });

  const shutdown = async () => {
    server.close(() => undefined);
    await eventBus.close();
    await pool.end();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  process.stderr.write(`${String(err)}\n`);
  process.exit(1);
});
