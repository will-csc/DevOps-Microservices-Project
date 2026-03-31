import express from "express";
import { createPool, withClient } from "./db";
import { readEnv } from "./env";
import { EventBus } from "./eventBus";
import { metricsHandler, metricsMiddleware } from "./metrics";
import { parseOrderCreatedEvent } from "./validation";

async function main() {
  const env = readEnv();
  const pool = createPool(env.databaseUrl);
  const eventBus = new EventBus(env.rabbitmqUrl);
  await eventBus.connect();

  await eventBus.subscribe({
    queueName: "inventory-service",
    bindings: ["order.created"],
    onMessage: async (_routingKey, payload) => {
      let event;
      try {
        event = parseOrderCreatedEvent(payload);
      } catch (err) {
        return;
      }

      try {
        await withClient(pool, async (client) => {
          await client.query("BEGIN");
          try {
            for (const item of event.items) {
              const inserted = await client.query<{ id: string }>(
                "INSERT INTO inventory_reservations (order_id, sku, quantity) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING id",
                [event.orderId, item.sku, item.quantity]
              );

              if (inserted.rowCount === 0) {
                continue;
              }

              const updated = await client.query<{ quantity: number }>(
                "UPDATE inventory SET quantity = quantity - $2 WHERE sku = $1 AND quantity >= $2 RETURNING quantity",
                [item.sku, item.quantity]
              );
              if (updated.rowCount === 0) {
                throw new Error("Insufficient stock");
              }
            }

            await client.query("COMMIT");
          } catch (err) {
            await client.query("ROLLBACK");
            throw err;
          }
        });

        await eventBus.publish({
          routingKey: "inventory.reserved",
          payload: {
            eventName: "InventoryReserved",
            orderId: event.orderId,
            requestId: event.requestId
          }
        });
      } catch (err) {
        await eventBus.publish({
          routingKey: "inventory.failed",
          payload: {
            eventName: "InventoryFailed",
            orderId: event.orderId,
            reason: (err as Error).message,
            requestId: event.requestId
          }
        });
      }
    }
  });

  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "256kb" }));
  app.use(metricsMiddleware);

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

  app.get("/inventory/:sku", async (req, res) => {
    const sku = req.params.sku;
    const result = await pool.query<{ sku: string; quantity: number }>(
      "SELECT sku, quantity FROM inventory WHERE sku = $1",
      [sku]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: "SKU not found" });
      return;
    }
    res.status(200).json(result.rows[0]);
  });

  app.get("/reservations/:orderId", async (req, res) => {
    const orderId = req.params.orderId;
    const result = await pool.query<{ order_id: string; sku: string; quantity: number; created_at: string }>(
      "SELECT order_id, sku, quantity, created_at FROM inventory_reservations WHERE order_id = $1 ORDER BY sku ASC",
      [orderId]
    );
    res.status(200).json({
      orderId,
      reservations: result.rows.map((r) => ({ sku: r.sku, quantity: r.quantity, createdAt: r.created_at }))
    });
  });

  const server = app.listen(env.port, () => {
    process.stdout.write(`inventory-service listening on :${env.port}\n`);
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

