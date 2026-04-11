import express from "express";
import { readEnv } from "./env";
import { metricsHandler, metricsMiddleware } from "./metrics";
import { proxyHttp } from "./proxy";

async function main() {
  const env = readEnv();

  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "256kb" }));
  app.use(metricsMiddleware);

  app.get("/", (_req, res) => {
    res.status(200).json({
      service: "api-gateway",
      ok: true,
      endpoints: {
        overview: "/",
        orders: "/orders",
        orderById: "/orders/:id",
        payments: "/payments",
        paymentByOrderId: "/payments/:orderId",
        inventory: "/inventory",
        inventoryBySku: "/inventory/:sku",
        reservations: "/reservations",
        reservationsByOrderId: "/reservations/:orderId",
        health: "/healthz",
        ready: "/readyz",
        metrics: "/metrics"
      }
    });
  });

  app.get("/healthz", (_req, res) => res.status(200).json({ ok: true }));

  app.get("/readyz", async (_req, res) => {
    try {
      const targets = [
        `${env.ordersUrl}/readyz`,
        `${env.paymentsUrl}/readyz`,
        `${env.inventoryUrl}/readyz`
      ];
      const results = await Promise.all(
        targets.map(async (url) => {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 1500);
          try {
            const r = await fetch(url, { signal: controller.signal });
            return r.ok;
          } finally {
            clearTimeout(timeout);
          }
        })
      );
      if (results.every(Boolean)) {
        res.status(200).json({ ready: true });
      } else {
        res.status(503).json({ ready: false });
      }
    } catch (err) {
      res.status(503).json({ ready: false });
    }
  });

  app.get("/metrics", metricsHandler);

  app.post("/orders", async (req, res) => {
    try {
      await proxyHttp(req, res, { baseUrl: env.ordersUrl }, "/orders");
    } catch (err) {
      res.status(502).json({ error: "Upstream request failed" });
    }
  });

  app.get("/orders", async (req, res) => {
    try {
      await proxyHttp(req, res, { baseUrl: env.ordersUrl }, "/orders");
    } catch (err) {
      res.status(502).json({ error: "Upstream request failed" });
    }
  });

  app.get("/orders/:id", async (req, res) => {
    try {
      await proxyHttp(req, res, { baseUrl: env.ordersUrl }, `/orders/${req.params.id}`);
    } catch (err) {
      res.status(502).json({ error: "Upstream request failed" });
    }
  });

  app.get("/payments/:orderId", async (req, res) => {
    try {
      await proxyHttp(req, res, { baseUrl: env.paymentsUrl }, `/payments/${req.params.orderId}`);
    } catch (err) {
      res.status(502).json({ error: "Upstream request failed" });
    }
  });

  app.get("/payments", async (req, res) => {
    try {
      await proxyHttp(req, res, { baseUrl: env.paymentsUrl }, "/payments");
    } catch (err) {
      res.status(502).json({ error: "Upstream request failed" });
    }
  });

  app.get("/inventory", async (req, res) => {
    try {
      await proxyHttp(req, res, { baseUrl: env.inventoryUrl }, "/inventory");
    } catch (err) {
      res.status(502).json({ error: "Upstream request failed" });
    }
  });

  app.get("/inventory/:sku", async (req, res) => {
    try {
      await proxyHttp(req, res, { baseUrl: env.inventoryUrl }, `/inventory/${req.params.sku}`);
    } catch (err) {
      res.status(502).json({ error: "Upstream request failed" });
    }
  });

  app.get("/reservations", async (req, res) => {
    try {
      await proxyHttp(req, res, { baseUrl: env.inventoryUrl }, "/reservations");
    } catch (err) {
      res.status(502).json({ error: "Upstream request failed" });
    }
  });

  app.get("/reservations/:orderId", async (req, res) => {
    try {
      await proxyHttp(req, res, { baseUrl: env.inventoryUrl }, `/reservations/${req.params.orderId}`);
    } catch (err) {
      res.status(502).json({ error: "Upstream request failed" });
    }
  });

  const server = app.listen(env.port, () => {
    process.stdout.write(`api-gateway listening on :${env.port}\n`);
  });

  const shutdown = async () => {
    server.close(() => undefined);
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  process.stderr.write(`${String(err)}\n`);
  process.exit(1);
});
