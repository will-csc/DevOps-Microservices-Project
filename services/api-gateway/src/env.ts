export type Env = {
  port: number;
  ordersUrl: string;
  paymentsUrl: string;
  inventoryUrl: string;
};

export function readEnv(): Env {
  const portRaw = process.env.PORT ?? "3000";
  const port = Number(portRaw);
  if (!Number.isFinite(port) || port <= 0) {
    throw new Error(`Invalid PORT: ${portRaw}`);
  }

  const ordersUrl = process.env.ORDERS_URL;
  if (!ordersUrl) throw new Error("Missing ORDERS_URL");

  const paymentsUrl = process.env.PAYMENTS_URL;
  if (!paymentsUrl) throw new Error("Missing PAYMENTS_URL");

  const inventoryUrl = process.env.INVENTORY_URL;
  if (!inventoryUrl) throw new Error("Missing INVENTORY_URL");

  return { port, ordersUrl, paymentsUrl, inventoryUrl };
}

