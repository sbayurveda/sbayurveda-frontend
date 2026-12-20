import { describe, it, expect, afterEach, vi } from "vitest";

const storage = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};

const visit = async (path, referrer = "") => {
  const url = new URL(path, "https://sbayurveda.com");
  vi.stubGlobal("window", { location: url });
  vi.stubGlobal("document", { referrer });
  vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Linux; Android 14) Mobile" });
  vi.stubGlobal("localStorage", storage());
  vi.stubGlobal("sessionStorage", storage());
  vi.resetModules();
  const m = await import("./attribution");
  m.initAttribution();
  return m.getAttribution();
};

describe("where an order came from", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each(["gclid", "gbraid", "wbraid", "gad_source"])("labels a click carrying %s as a Google ad", async (key) => {
    expect(await visit(`/product/1?${key}=abc`, "https://www.google.com/")).toMatchObject({ sourceType: "utm", utmSource: "google", utmMedium: "cpc" });
  });

  it("keeps our own campaign labels", async () => {
    expect(await visit("/track-order?utm_source=sms&utm_medium=sms&utm_campaign=reorder"))
      .toMatchObject({ sourceType: "utm", utmSource: "sms", utmMedium: "sms", utmCampaign: "reorder" });
  });

  it("does not call a direct visit, or a free Google listing, an ad", async () => {
    const direct = await visit("/");
    expect(direct.sourceType).toBe("typein");
    expect(direct.utmMedium).toBeUndefined();
    expect(await visit("/product/1?srsltid=xyz", "https://www.google.com/")).toMatchObject({ sourceType: "organic", utmSource: "www.google.com" });
  });
});
