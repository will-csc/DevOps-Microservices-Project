import client from "prom-client";
import type { Request, Response, NextFunction } from "express";

const register = new client.Registry();
client.collectDefaultMetrics({ register });

const httpRequestDurationMs = new client.Histogram({
  name: "http_request_duration_ms",
  help: "Duration of HTTP requests in ms",
  labelNames: ["method", "route", "status_code"],
  buckets: [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000]
});

register.registerMetric(httpRequestDurationMs);

export function metricsMiddleware(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    const route =
      (req.route && typeof req.route.path === "string" && req.route.path) ||
      req.path ||
      "unknown";
    httpRequestDurationMs
      .labels(req.method, route, String(res.statusCode))
      .observe(duration);
  });
  next();
}

export async function metricsHandler(_req: Request, res: Response) {
  res.setHeader("Content-Type", register.contentType);
  res.status(200).send(await register.metrics());
}

