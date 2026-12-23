import { describe, expect, it } from "vitest";
import { db, resetDb } from "../src/db";
import {
  computeTotals,
  isPriceLockActive,
  lastSinglePenDispatch,
} from "../src/lib/pricing";
import type { Order } from "../src/types";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2027-01-20T10:00:00Z");

describe("isPriceLockActive", () => {
  it("is off when there was no previous single pen", () => {
    expect(isPriceLockActive(null, now)).toBe(false);
  });
  it("is on 24 days after dispatch", () => {
    expect(isPriceLockActive(new Date(now.getTime() - 24 * DAY), now)).toBe(true);
  });
  it("is off 25 days and 1 hour after dispatch", () => {
    const dispatched = new Date(now.getTime() - 25 * DAY - 60 * 60 * 1000);
    expect(isPriceLockActive(dispatched, now)).toBe(false);
  });
});

describe("computeTotals", () => {
  resetDb();

  it("adds delivery to a zero-VAT order", () => {
    const t = computeTotals(
      [{ productId: 1, quantity: 1, unitPrice: "109.00" }],
      db.products,
      "4.99",
    );
    expect(t).toEqual({
      subtotal: "109.00",
      vat: "0.00",
      delivery: "4.99",
      total: "113.99",
    });
  });

  it("works out the VAT included in a 20% item", () => {
    const t = computeTotals(
      [{ productId: 3, quantity: 1, unitPrice: "12.00" }],
      db.products,
      "4.99",
    );
    expect(t.vat).toBe("2.00");
    expect(t.total).toBe("16.99");
  });
});

describe("computeTotals with mixed lines", () => {
  it("returns a 2-decimal total and only the VAT inside the 20% lines", () => {
    resetDb();
    const t = computeTotals(
      [
        { productId: 1, quantity: 1, unitPrice: "149.00" },
        { productId: 4, quantity: 3, unitPrice: "3.50" },
      ],
      db.products,
      "4.99",
    );
    expect(t).toEqual({ subtotal: "159.50", vat: "1.75", delivery: "4.99", total: "164.49" });
  });
});

describe("price lock boundary", () => {
  const limit = 25 * DAY;
  it("is on 1ms before 25 days", () => {
    expect(isPriceLockActive(new Date(now.getTime() - limit + 1), now)).toBe(true);
  });
  it("is off at exactly 25 days", () => {
    expect(isPriceLockActive(new Date(now.getTime() - limit), now)).toBe(false);
  });
});

describe("lastSinglePenDispatch", () => {
  it("uses the most recent dispatch, whatever order the rows are in", () => {
    resetDb();
    const order = (id: number, dispatchedAt: Date): Order => ({
      id, userId: "u_alice", status: "dispatched",
      lines: [{ productId: 1, quantity: 1, unitPrice: "149.00" }],
      subtotal: "149.00", vat: "0.00", delivery: "4.99", total: "153.99",
      createdAt: dispatchedAt, dispatchedAt, paymentId: `pay_${id}`,
    });
    const older = new Date("2026-10-01T10:00:00Z");
    const newer = new Date("2027-01-10T10:00:00Z");
    expect(lastSinglePenDispatch([order(1, older), order(2, newer)], db.products)).toEqual(newer);
    expect(lastSinglePenDispatch([order(2, newer), order(1, older)], db.products)).toEqual(newer);
  });
});
