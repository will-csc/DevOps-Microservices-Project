import amqp from "amqplib";

export type PublishInput = {
  routingKey: string;
  payload: unknown;
};

export type Subscription = {
  queueName: string;
  bindings: string[];
  onMessage: (routingKey: string, payload: unknown) => Promise<void>;
};

export class EventBus {
  private connection?: amqp.ChannelModel;
  private channel?: amqp.Channel;
  private readonly url: string;
  private readonly exchangeName: string;

  constructor(url: string, exchangeName = "events") {
    this.url = url;
    this.exchangeName = exchangeName;
  }

  async connect(): Promise<void> {
    const connection = await amqp.connect(this.url);
    const channel = await connection.createChannel();
    await channel.assertExchange(this.exchangeName, "topic", {
      durable: true
    });
    this.connection = connection;
    this.channel = channel;
  }

  async close(): Promise<void> {
    const channel = this.channel;
    const connection = this.connection;
    this.channel = undefined;
    this.connection = undefined;
    await channel?.close().catch(() => undefined);
    await connection?.close().catch(() => undefined);
  }

  async publish({ routingKey, payload }: PublishInput): Promise<void> {
    if (!this.channel) {
      throw new Error("EventBus not connected");
    }
    const body = Buffer.from(JSON.stringify(payload));
    this.channel.publish(this.exchangeName, routingKey, body, {
      contentType: "application/json",
      deliveryMode: 2
    });
  }

  async subscribe(sub: Subscription): Promise<void> {
    if (!this.channel) {
      throw new Error("EventBus not connected");
    }

    await this.channel.assertQueue(sub.queueName, {
      durable: true
    });

    for (const binding of sub.bindings) {
      await this.channel.bindQueue(sub.queueName, this.exchangeName, binding);
    }

    await this.channel.consume(
      sub.queueName,
      async (msg: amqp.ConsumeMessage | null) => {
        if (!msg) return;
        try {
          const routingKey = msg.fields.routingKey;
          const content = msg.content.toString("utf-8");
          const payload = content ? JSON.parse(content) : null;
          await sub.onMessage(routingKey, payload);
          this.channel?.ack(msg);
        } catch (err) {
          this.channel?.nack(msg, false, false);
        }
      },
      { noAck: false }
    );
  }
}
