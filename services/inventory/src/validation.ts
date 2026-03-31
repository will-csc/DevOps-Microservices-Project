export type OrderCreatedEvent = {
  orderId: string;
  items: Array<{ sku: string; quantity: number }>;
  requestId?: string;
};

export function parseOrderCreatedEvent(payload: unknown): OrderCreatedEvent {
  if (!payload || typeof payload !== "object") throw new Error("payload inválido");
  const anyPayload = payload as Record<string, unknown>;

  const orderId = anyPayload.orderId;
  if (typeof orderId !== "string" || orderId.trim().length === 0) throw new Error("orderId inválido");

  const items = anyPayload.items;
  if (!Array.isArray(items) || items.length === 0) throw new Error("items inválido");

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

  const requestId = anyPayload.requestId;
  return { orderId, items: parsedItems, requestId: typeof requestId === "string" ? requestId : undefined };
}

