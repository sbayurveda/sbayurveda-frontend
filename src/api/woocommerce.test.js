import { describe, it, expect } from "vitest";
import { fetchAllProducts, getWithRetry } from "./woocommerce.js";

describe("loading the catalogue", () => {
  it("loads every page, never more than five at once, in page order", async () => {
    let now = 0;
    let most = 0;
    const get = async (url) => {
      const page = Number(new URL(url).searchParams.get("page"));
      now += 1; most = Math.max(most, now);
      await new Promise((ok) => setTimeout(ok, 5));
      now -= 1;
      return { data: [`p${page}`], totalPages: 22 };
    };
    const seen = [];
    const all = await fetchAllProducts({ get, onPage: (d) => seen.push(...d) });
    expect(all).toEqual(Array.from({ length: 22 }, (_, i) => `p${i + 1}`));
    expect(seen).toHaveLength(22);
    expect(most).toBeLessThanOrEqual(5);
  });

  it("tries a failed page again, and gives up after three tries", async () => {
    let calls = 0;
    const flaky = async () => { calls += 1; if (calls < 3) throw new Error("500"); return { data: ["ok"] }; };
    expect(await getWithRetry("u", { get: flaky, wait: 1 })).toEqual({ data: ["ok"] });
    expect(calls).toBe(3);
    let n = 0;
    await expect(getWithRetry("u", { get: async () => { n += 1; throw new Error("down"); }, wait: 1 })).rejects.toThrow("down");
    expect(n).toBe(3);
  });
});
