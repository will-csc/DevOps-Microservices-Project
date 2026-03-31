import test from "node:test";
import assert from "node:assert/strict";
import { readEnv } from "../src/env";

test("readEnv falha quando ORDERS_URL não existe", () => {
  const old = { ...process.env };
  try {
    process.env = { PORT: "3000", PAYMENTS_URL: "http://x", INVENTORY_URL: "http://y" };
    assert.throws(() => readEnv(), /ORDERS_URL/);
  } finally {
    process.env = old;
  }
});

