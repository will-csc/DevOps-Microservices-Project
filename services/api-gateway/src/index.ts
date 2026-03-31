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
    await proxyHttp(req, res, { baseUrl: env.ordersUrl }, "/orders");
  });

  app.get("/orders/:id", async (req, res) => {
    await proxyHttp(req, res, { baseUrl: env.ordersUrl }, `/orders/${req.params.id}`);
  });

  app.get("/payments/:orderId", async (req, res) => {
    await proxyHttp(req, res, { baseUrl: env.paymentsUrl }, `/payments/${req.params.orderId}`);
  });

  app.get("/inventory/:sku", async (req, res) => {
    await proxyHttp(req, res, { baseUrl: env.inventoryUrl }, `/inventory/${req.params.sku}`);
  });

  app.get("/reservations/:orderId", async (req, res) => {
    await proxyHttp(req, res, { baseUrl: env.inventoryUrl }, `/reservations/${req.params.orderId}`);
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

