export type CreateOrderInput = {
  amountCents: number;
  items: Array<{ sku: string; quantity: number }>;
};

export function parseCreateOrderInput(body: unknown): CreateOrderInput {
  if (!body || typeof body !== "object") {
    throw new Error("Body inválido");
  }
  const anyBody = body as Record<string, unknown>;

  const amountCents = anyBody.amountCents;
  if (typeof amountCents !== "number" || !Number.isInteger(amountCents) || amountCents <= 0) {
    throw new Error("amountCents inválido");
  }

  const items = anyBody.items;
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("items inválido");
  }

  const parsedItems = items.map((item) => {
    if (!item || typeof item !== "object") throw new Error("item inválido");
    const anyItem = item as Record<string, unknown>;
    const sku = anyItem.sku;
    const quantity = anyItem.quantity;
    if (typeof sku !== "string" || sku.trim().length === 0) throw new Error("sku inválido");
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity <= 0)
      throw new Error("quantity inválido");
    return { sku, quantity };
  });

  return { amountCents, items: parsedItems };
}

