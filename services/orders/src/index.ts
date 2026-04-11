import express from "express";
import { randomUUID } from "crypto";
import { createPool, withClient } from "./db";
import { readEnv } from "./env";
import { EventBus } from "./eventBus";
import { metricsHandler, metricsMiddleware } from "./metrics";
import { parseCreateOrderInput } from "./validation";

async function main() {
  const env = readEnv();
  const pool = createPool(env.databaseUrl);
  const eventBus = new EventBus(env.rabbitmqUrl);
  await eventBus.connect();

  await eventBus.subscribe({
    queueName: "orders-service",
    bindings: ["payment.authorized", "inventory.reserved", "inventory.failed"],
    onMessage: async (routingKey, payload) => {
      if (!payload || typeof payload !== "object") return;
      const anyPayload = payload as Record<string, unknown>;
      const orderId = anyPayload.orderId;
      if (typeof orderId !== "string") return;

      await withClient(pool, async (client) => {
        const current = await client.query<{ status: string }>(
          "SELECT status FROM orders WHERE id = $1",
          [orderId]
        );
        const currentStatus = current.rows[0]?.status;
        if (!currentStatus) return;

        if (routingKey === "inventory.failed") {
          await client.query("UPDATE orders SET status = $2 WHERE id = $1", [orderId, "FAILED"]);
          return;
        }

        if (routingKey === "payment.authorized") {
          if (currentStatus === "INVENTORY_RESERVED") {
            await client.query("UPDATE orders SET status = $2 WHERE id = $1", [orderId, "COMPLETED"]);
          } else if (currentStatus === "CREATED") {
            await client.query("UPDATE orders SET status = $2 WHERE id = $1", [
              orderId,
              "PAYMENT_AUTHORIZED"
            ]);
          }
          return;
        }

        if (routingKey === "inventory.reserved") {
          if (currentStatus === "PAYMENT_AUTHORIZED") {
            await client.query("UPDATE orders SET status = $2 WHERE id = $1", [orderId, "COMPLETED"]);
          } else if (currentStatus === "CREATED") {
            await client.query("UPDATE orders SET status = $2 WHERE id = $1", [
              orderId,
              "INVENTORY_RESERVED"
            ]);
          }
        }
      });
    }
  });

  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "256kb" }));
  app.use(metricsMiddleware);

  app.get("/", async (_req, res) => {
    const counts = await Promise.all([
      pool.query<{ count: string }>("SELECT COUNT(*)::text AS count FROM orders"),
      pool.query<{ count: string }>("SELECT COUNT(*)::text AS count FROM order_items")
    ]);

    res.status(200).json({
      service: "orders",
      ok: true,
      endpoints: {
        listOrders: "/orders",
        getOrderById: "/orders/:id",
        createOrder: "POST /orders",
        health: "/healthz",
        ready: "/readyz",
        metrics: "/metrics"
      },
      counts: {
        orders: Number(counts[0].rows[0].count),
        orderItems: Number(counts[1].rows[0].count)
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

  app.post("/orders", async (req, res) => {
    const requestId = req.header("x-request-id") ?? randomUUID();
    try {
      const input = parseCreateOrderInput(req.body);
      const order = await withClient(pool, async (client) => {
        await client.query("BEGIN");
        try {
          const created = await client.query<{ id: string; status: string; amount_cents: number }>(
            "INSERT INTO orders (status, amount_cents) VALUES ($1, $2) RETURNING id, status, amount_cents",
            ["CREATED", input.amountCents]
          );
          const orderId = created.rows[0].id;
          for (const item of input.items) {
            await client.query(
              "INSERT INTO order_items (order_id, sku, quantity) VALUES ($1, $2, $3)",
              [orderId, item.sku, item.quantity]
            );
          }
          await client.query("COMMIT");
          return { id: orderId, status: created.rows[0].status, amountCents: created.rows[0].amount_cents };
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        }
      });

      await eventBus.publish({
        routingKey: "order.created",
        payload: {
          eventName: "OrderCreated",
          orderId: order.id,
          amountCents: input.amountCents,
          items: input.items,
          requestId
        }
      });

      res.status(201).json({ order, requestId });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get("/orders", async (_req, res) => {
    const orders = await pool.query<{ id: string; status: string; amount_cents: number; created_at: string }>(
      "SELECT id, status, amount_cents, created_at FROM orders ORDER BY created_at ASC"
    );
    const items = await pool.query<{ order_id: string; sku: string; quantity: number }>(
      "SELECT order_id, sku, quantity FROM order_items ORDER BY order_id ASC, sku ASC"
    );

    const itemsByOrderId = new Map<string, Array<{ sku: string; quantity: number }>>();
    for (const item of items.rows) {
      const current = itemsByOrderId.get(item.order_id) ?? [];
      current.push({ sku: item.sku, quantity: item.quantity });
      itemsByOrderId.set(item.order_id, current);
    }

    res.status(200).json({
      total: orders.rows.length,
      orders: orders.rows.map((order) => ({
        id: order.id,
        status: order.status,
        amountCents: order.amount_cents,
        createdAt: order.created_at,
        items: itemsByOrderId.get(order.id) ?? []
      }))
    });
  });

  app.get("/orders/:id", async (req, res) => {
    const orderId = req.params.id;
    const order = await pool.query<{ id: string; status: string; amount_cents: number; created_at: string }>(
      "SELECT id, status, amount_cents, created_at FROM orders WHERE id = $1",
      [orderId]
    );
    if (order.rows.length === 0) {
      res.status(404).json({ error: "Order not found" });
      return;
    }
    const items = await pool.query<{ sku: string; quantity: number }>(
      "SELECT sku, quantity FROM order_items WHERE order_id = $1 ORDER BY sku ASC",
      [orderId]
    );

    res.status(200).json({
      id: order.rows[0].id,
      status: order.rows[0].status,
      amountCents: order.rows[0].amount_cents,
      createdAt: order.rows[0].created_at,
      items: items.rows
    });
  });

  const server = app.listen(env.port, () => {
    process.stdout.write(`orders-service listening on :${env.port}\n`);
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

