import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app";
import { db, resetDb } from "../src/db";

beforeEach(() => resetDb());

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

describe("API", () => {
  it("lists products", async () => {
    const res = await app.request("/products");
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: unknown[] };
    expect(json.data.length).toBe(4);
  });

  it("refuses to place an order without a user", async () => {
    const res = await post("/orders", { lines: [{ productId: 1, quantity: 1 }] });
    expect(res.status).toBe(401);
  });

  it("places an order at the standard price for a first-time customer", async () => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(201);
    const json = (await res.json()) as { data: { total: string; status: string } };
    expect(json.data.status).toBe("pending");
    expect(json.data.total).toBe("153.99");
  });

  it("rejects an unknown product", async () => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 999, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(400);
  });
});

const placeOrder = async (userId: string) => {
  const res = await post("/orders", { lines: [{ productId: 1, quantity: 1 }] }, { "x-user-id": userId });
  return ((await res.json()) as { data: { id: number } }).data.id;
};

describe("order privacy", () => {
  it("shows an order to its owner only", async () => {
    const id = await placeOrder("u_alice");
    const own = await app.request(`/orders/${id}`, { headers: { "x-user-id": "u_alice" } });
    const other = await app.request(`/orders/${id}`, { headers: { "x-user-id": "u_bob" } });
    expect(own.status).toBe(200);
    expect(other.status).toBe(404);
  });
});

const pay = (orderId: number) =>
  post("/webhooks/payment", { orderId, paymentId: `pay_${orderId}`, status: "paid" }, { "x-webhook-secret": "test-secret" });
const aliceCredit = () => db.users.find((u) => u.id === "u_alice")?.credit;

describe("payment webhook", () => {
  it("credits the referrer once when the same webhook is repeated", async () => {
    const id = await placeOrder("u_bob");
    await pay(id);
    expect((await pay(id)).status).toBe(200);
    expect(aliceCredit()).toBe("5.00");
  });

  it("does not move a dispatched order back to paid", async () => {
    const id = await placeOrder("u_bob");
    await pay(id);
    db.orders[0]!.status = "dispatched";
    await pay(id);
    expect(db.orders[0]!.status).toBe("dispatched");
  });
});

describe("referral reward", () => {
  it("is not paid again for the friend's second order", async () => {
    await pay(await placeOrder("u_bob"));
    await pay(await placeOrder("u_bob"));
    expect(aliceCredit()).toBe("5.00");
  });
});

describe("order validation", () => {
  it.each([0, -1, 1.5])("rejects quantity %s", async (quantity) => {
    const res = await post("/orders", { lines: [{ productId: 1, quantity }] }, { "x-user-id": "u_alice" });
    expect(res.status).toBe(400);
  });
});
