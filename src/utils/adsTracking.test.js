import { describe, it, expect, beforeEach } from "vitest";
import { trackAddToCart, trackBeginCheckout, trackPurchase } from "./adsTracking.js";

function fakeStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

describe("trackPurchase", () => {
  beforeEach(() => { globalThis.localStorage = fakeStorage(); });

  it("sends a purchase event with the order id, amount and INR", () => {
    const calls = [];
    const ok = trackPurchase({ orderId: "16200", value: 838, items: [{ name: "A", qty: 2, price: 419 }] }, (...a) => calls.push(a));
    expect(ok).toBe(true);
    expect(calls[0][0]).toBe("event");
    expect(calls[0][1]).toBe("purchase");
    expect(calls[0][2]).toMatchObject({ transaction_id: "16200", value: 838, currency: "INR" });
  });

  it("never sends the same order twice", () => {
    const calls = [];
    const g = (...a) => calls.push(a);
    trackPurchase({ orderId: "1", value: 100 }, g);
    const afterFirst = calls.length;
    expect(trackPurchase({ orderId: "1", value: 100 }, g)).toBe(false);
    expect(calls.length).toBe(afterFirst);
  });

  it("does nothing, and does not throw, without a tag or with bad input", () => {
    expect(trackPurchase({ orderId: "2", value: 100 }, undefined)).toBe(false);
    expect(trackPurchase({ orderId: "", value: 100 }, () => {})).toBe(false);
    expect(trackPurchase({ orderId: "3", value: 0 }, () => {})).toBe(false);
  });

  it("swallows an exception thrown by the tag", () => {
    expect(trackPurchase({ orderId: "4", value: 100 }, () => { throw new Error("blocked"); })).toBe(false);
  });

  it("still works when storage is blocked", () => {
    globalThis.localStorage = { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); } };
    const calls = [];
    expect(trackPurchase({ orderId: "5", value: 100 }, (...a) => calls.push(a))).toBe(true);
  });
});

describe("Google Ads conversion", () => {
  beforeEach(() => { globalThis.localStorage = fakeStorage(); });
  it("is switched off: an order goes to Analytics only, never to Google Ads", () => {
    const calls = [];
    trackPurchase({ orderId: "9001", value: 500 }, (...a) => calls.push(a));
    expect(calls.find((c) => c[1] === "conversion")).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0][2]).toMatchObject({ send_to: "G-5XL03BG0C7", transaction_id: "9001" });
  });
});

describe("Google Analytics shop steps", () => {
  const product = { id: "wc-12", name: "Chyawanprash", brand: "Dabur", price: 250 };
  it("reports add to basket to Analytics only, never as an Ads conversion", () => {
    const calls = [];
    expect(trackAddToCart(product, 2, (...a) => calls.push(a))).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0][1]).toBe("add_to_cart");
    expect(calls[0][2]).toMatchObject({ send_to: "G-5XL03BG0C7", value: 500, currency: "INR", items: [{ item_id: "wc-12", item_name: "Chyawanprash", item_brand: "Dabur", price: 250, quantity: 2 }] });
  });
  it("reports checkout started with the basket", () => {
    const calls = [];
    expect(trackBeginCheckout([{ ...product, qty: 1 }], 286, (...a) => calls.push(a))).toBe(true);
    expect(calls[0][1]).toBe("begin_checkout");
    expect(calls[0][2]).toMatchObject({ send_to: "G-5XL03BG0C7", value: 286 });
  });
  it("never throws and sends nothing without the tag or an empty basket", () => {
    expect(trackAddToCart(product, 1, undefined)).toBe(false);
    expect(trackAddToCart(product, 1, () => { throw new Error("blocked"); })).toBe(false);
    expect(trackBeginCheckout([], 0, () => {})).toBe(false);
  });
});
