import { describe, it, expect } from "vitest";
import { mapReview } from "./woocommerce.js";

describe("mapReview", () => {
  it("keeps only plain text, the first name, and the real rating", () => {
    const r = mapReview({ id: 1, rating: 4, review: "<p>Very&nbsp;good   oil</p>", reviewer: "Meena Kumari", verified: true, date_created: "2026-07-17T19:23:48", product_name: "Oil" });
    expect(r).toEqual({ id: 1, rating: 4, text: "Very good oil", name: "Meena", verified: true, date: "2026-07-17", productName: "Oil" });
  });
  it("copes with missing fields", () => {
    expect(mapReview({ id: 2 })).toMatchObject({ rating: 0, text: "", name: "Customer", verified: false });
  });
});
