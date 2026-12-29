import { describe, it, expect } from "vitest";
import { inferHealthConcerns, usedForLine } from "./healthConcernInference";

const desc = (used, ingredients = "") =>
  `<p>X is a classical herbal jam.</p><p><strong>What's in it:</strong> ${ingredients}</p>` +
  `<p><strong>Traditionally used for:</strong> ${used}</p><p><strong>Caution:</strong> Keep out of reach of children.</p>`;

describe("inferHealthConcerns", () => {
  it("reads the used-for line, not the ingredient list", () => {
    const d = desc("relief from constipation.", "Trivrit, Amalaki, Yashtimadhu, with jaggery or sugar and honey.");
    expect(inferHealthConcerns("Trivril Leham", d)[0]).toBe("digestive");
  });

  it("puts the primary (first-mentioned) use first", () => {
    const d = desc("skin health, including itching, and joint comfort.");
    expect(inferHealthConcerns("Some Kwatham Tablet", d)).toEqual(["hair-care", "joint-pain"]);
  });

  it("does not read women's as men's", () => {
    const d = desc("women&#8217;s wellness.");
    expect(inferHealthConcerns("Kulathadi Kashayam", d)).toEqual(["womens-health"]);
    expect(inferHealthConcerns("Spermakot", desc("men’s strength and vitality."))).toEqual(["mens-health"]);
  });

  it("falls back to the name when the used-for line matches nothing", () => {
    expect(inferHealthConcerns("Hingwastak Churna", desc("eye health."))[0]).toBe("digestive");
    expect(inferHealthConcerns("Elaneer Kuzhampu", desc("eye care."))).toEqual(["general"]);
  });

  it("uses an approved category for the product id first", () => {
    // 9594 is Kottakkal Manjishthadi Kwatham (Brihat), approved as skin & hair.
    expect(inferHealthConcerns("Manjishthadi Kwatham", desc("digestion."), "", 9594)).toEqual(["hair-care"]);
  });

  it("keeps the old behaviour for products without a used-for line", () => {
    expect(inferHealthConcerns("Dabur Chyawanprash", "<p>Classic immunity jam with amla.</p>")[0]).toBe("immunity");
    expect(inferHealthConcerns("Unknown Product", "<p>No keywords here.</p>")).toEqual(["general"]);
  });

  it("extracts the used-for text", () => {
    expect(usedForLine(desc("liver health."))).toBe("liver health.");
    expect(usedForLine("<p>none</p>")).toBe("");
  });
});
