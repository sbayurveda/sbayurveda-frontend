import { afterEach, expect, it, vi } from "vitest";
import { fetchRetry } from "./fetchRetry.mjs";

afterEach(() => vi.unstubAllGlobals());
const opts = { tries: 3, waitMs: 0 };

it("recovers from a refused connection and a server error", async () => {
  const fetch = vi.fn()
    .mockRejectedValueOnce(new Error("fetch failed"))
    .mockResolvedValueOnce({ status: 503 })
    .mockResolvedValueOnce({ status: 200, ok: true });
  vi.stubGlobal("fetch", fetch);
  expect((await fetchRetry("x", opts)).ok).toBe(true);
});

it("still fails when the shop stays down, so the deploy is aborted", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("fetch failed")));
  await expect(fetchRetry("x", opts)).rejects.toThrow("fetch failed");
});
