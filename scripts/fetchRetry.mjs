// The shop's WordPress is slow and now and then refuses a connection. One such
// moment used to fail the whole deploy, so each request gets a few tries.
//
// Hostinger's network also refuses GitHub's machines at times, with a 403 or
// 429 or a dropped connection. Those are retried too, and the exact answer is
// printed, because "0 products" in the log says nothing about why.
const REFUSED = [403, 408, 429];

export async function fetchRetry(url, { tries = 4, waitMs = 10000 } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    const last = attempt >= tries;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (res.status < 500 && !REFUSED.includes(res.status)) return res;
      console.warn(`Catalogue answered ${res.status} (${res.headers?.get?.("server") || "unknown server"}), ${last ? "giving up" : "trying again"} (${attempt}).`);
      if (last) return res;
    } catch (err) {
      const why = [err.message, err.cause?.code].filter(Boolean).join(", ");
      if (last) throw err;
      console.warn(`Catalogue not reached (${why}), trying again (${attempt}).`);
    }
    await new Promise((r) => setTimeout(r, waitMs * attempt));
  }
}
