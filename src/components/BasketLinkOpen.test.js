import { describe, it, expect } from "vitest";
import { parseBasket } from "./BasketLinkOpen.jsx";

describe("basket link", () => {
  it("reads product ids and quantities", () => {
    expect(parseBasket("12x1.345x2")).toEqual([{ id: "wc-12", qty: 1 }, { id: "wc-345", qty: 2 }]);
  });
  it("ignores anything else, and caps the list and quantities", () => {
    expect(parseBasket("abc.12x0.0x3.<script>.7x99")).toEqual([{ id: "wc-7", qty: 20 }]);
    expect(parseBasket(Array.from({ length: 12 }, (_, i) => `${i + 1}x1`).join("."))).toHaveLength(8);
    expect(parseBasket("")).toEqual([]);
  });
});
