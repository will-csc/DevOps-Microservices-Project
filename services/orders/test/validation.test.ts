import test from "node:test";
import assert from "node:assert/strict";
import { parseCreateOrderInput } from "../src/validation";

test("parseCreateOrderInput aceita payload válido", () => {
  const input = parseCreateOrderInput({
    amountCents: 1234,
    items: [{ sku: "SKU-1", quantity: 2 }]
  });
  assert.equal(input.amountCents, 1234);
  assert.equal(input.items.length, 1);
  assert.equal(input.items[0].sku, "SKU-1");
});

test("parseCreateOrderInput rejeita amountCents inválido", () => {
  assert.throws(() => parseCreateOrderInput({ amountCents: 0, items: [{ sku: "SKU-1", quantity: 1 }] }));
});

