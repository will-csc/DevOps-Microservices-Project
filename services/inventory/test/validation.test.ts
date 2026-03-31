import test from "node:test";
import assert from "node:assert/strict";
import { parseOrderCreatedEvent } from "../src/validation";

test("parseOrderCreatedEvent aceita evento válido", () => {
  const event = parseOrderCreatedEvent({
    orderId: "o-1",
    items: [{ sku: "SKU-1", quantity: 1 }],
    requestId: "r-1"
  });
  assert.equal(event.orderId, "o-1");
  assert.equal(event.items.length, 1);
  assert.equal(event.items[0].sku, "SKU-1");
  assert.equal(event.requestId, "r-1");
});

test("parseOrderCreatedEvent rejeita payload inválido", () => {
  assert.throws(() => parseOrderCreatedEvent({ orderId: "", items: [] }));
});

