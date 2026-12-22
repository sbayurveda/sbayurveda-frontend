// Two tabs share one saved cart: what one adds, the other must keep.
import { describe, it, expect, beforeEach, vi } from "vitest";

describe("cart across tabs", () => {
  let listeners;
  beforeEach(() => {
    vi.resetModules();
    listeners = [];
    const data = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k) => (data.has(k) ? data.get(k) : null),
      setItem: (k, v) => data.set(k, String(v)),
      removeItem: (k) => data.delete(k),
    });
    vi.stubGlobal("window", { addEventListener: (type, fn) => type === "storage" && listeners.push(fn), localStorage: globalThis.localStorage });
  });

  it("a stale tab picks up the newer cart instead of saving over it", async () => {
    const { useStore } = await import("./store.js");
    useStore.getState().addToCart({ id: "wc-1", name: "A" });
    // Another tab adds a second item and saves the cart.
    const key = useStore.persist.getOptions().name;
    const saved = JSON.parse(localStorage.getItem(key));
    saved.state.cart.push({ id: "wc-2", qty: 1 });
    localStorage.setItem(key, JSON.stringify(saved));
    for (const fn of listeners) fn({ key });
    await Promise.resolve();
    // This tab now touches its cart; both items must survive.
    useStore.getState().updateQty("wc-1", 2);
    expect(JSON.parse(localStorage.getItem(key)).state.cart).toEqual([{ id: "wc-1", qty: 2 }, { id: "wc-2", qty: 1 }]);
  });
});
