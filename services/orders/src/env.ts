export type Env = {
  port: number;
  databaseUrl: string;
  rabbitmqUrl: string;
};

export function readEnv(): Env {
  const portRaw = process.env.PORT ?? "3001";
  const port = Number(portRaw);
  if (!Number.isFinite(port) || port <= 0) {
    throw new Error(`Invalid PORT: ${portRaw}`);
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("Missing DATABASE_URL");
  }

  const rabbitmqUrl = process.env.RABBITMQ_URL;
  if (!rabbitmqUrl) {
    throw new Error("Missing RABBITMQ_URL");
  }

  return { port, databaseUrl, rabbitmqUrl };
}

