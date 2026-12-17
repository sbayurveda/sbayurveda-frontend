// The shop's WordPress is slow and now and then refuses a connection. One such
// moment used to fail the whole deploy, so each request gets a few tries.
export async function fetchRetry(url, { tries = 4, waitMs = 10000 } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    const last = attempt >= tries;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (res.status < 500 || last) return res;
      console.warn(`Catalogue answered ${res.status}, trying again (${attempt}).`);
    } catch (err) {
      if (last) throw err;
      console.warn(`Catalogue not reached (${err.message}), trying again (${attempt}).`);
    }
    await new Promise((r) => setTimeout(r, waitMs * attempt));
  }
}
