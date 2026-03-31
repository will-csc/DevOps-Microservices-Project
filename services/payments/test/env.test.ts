import test from "node:test";
import assert from "node:assert/strict";
import { readEnv } from "../src/env";

test("readEnv falha quando DATABASE_URL não existe", () => {
  const old = { ...process.env };
  try {
    process.env = { PORT: "3002", RABBITMQ_URL: "amqp://x" };
    assert.throws(() => readEnv(), /DATABASE_URL/);
  } finally {
    process.env = old;
  }
});

