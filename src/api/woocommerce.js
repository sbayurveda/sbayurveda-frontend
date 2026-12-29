// Client for the WooCommerce Store API (public, no auth keys needed — safe to
// call directly from the browser). Docs: https://github.com/woocommerce/woocommerce/blob/trunk/plugins/woocommerce/src/StoreApi/docs/products.md
//
// IMPORTANT: this requires CORS to be enabled on the WordPress site for our
// origin (see README for the snippet). Without it, these calls will be
// blocked by the browser even though they succeed from curl/servers.

const WC_BASE = "https://old.sbayurveda.com/wp-json/wc/store/v1";
const PAGE_SIZE = 100;

async function getJson(url) {
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) {
    throw new Error(`WooCommerce API error ${res.status} for ${url}`);
  }
  const totalPages = Number(res.headers.get("X-WP-TotalPages") || 1);
  const total = Number(res.headers.get("X-WP-Total") || 0);
  const data = await res.json();
  return { data, totalPages, total };
}

// The store's hosting answers some requests with a server error when too many
// arrive at once: all 22 pages together failed 3-4 of them on most tries, and a
// first-time visitor then saw "Couldn't load products". A few at a time, with a
// retry after a pause, loads every page.
const AT_ONCE = 5;
const TRIES = 3;
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));

export async function getWithRetry(url, { tries = TRIES, wait = 1500, get = getJson } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await get(url);
    } catch (err) {
      if (attempt >= tries) throw err;
      await pause(wait * attempt);
    }
  }
}

// Fetches every product in the catalog: the first page says how many pages
// there are, then the rest load a few at a time.
// `onPage(rawPageProducts)` fires as soon as each page resolves (page 1 first,
// then whichever others finish, in whatever order) so callers can render
// products progressively instead of waiting for the whole catalog.
export async function fetchAllProducts({ onPage, get = getWithRetry } = {}) {
  const url = (page) => `${WC_BASE}/products?per_page=${PAGE_SIZE}&page=${page}`;
  const first = await get(url(1));
  onPage?.(first.data);
  const pages = [first.data];

  const queue = [];
  for (let page = 2; page <= first.totalPages; page++) queue.push(page);
  const worker = async () => {
    while (queue.length) {
      const page = queue.shift();
      const r = await get(url(page));
      onPage?.(r.data);
      pages[page - 1] = r.data;
    }
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, worker));

  return pages.flat();
}

export async function fetchBrands() {
  const { data } = await getJson(`${WC_BASE}/products/brands?per_page=100`);
  return data;
}

export async function fetchCategories() {
  const { data } = await getJson(`${WC_BASE}/products/categories?per_page=100`);
  return data;
}

// Real reviews from WooCommerce, newest first. `productId` is the WooCommerce
// number or our "wc-123" form; leave it out for the latest across the shop.
export function mapReview(r) {
  const text = String(r.review || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  return {
    id: r.id,
    rating: Number(r.rating) || 0,
    text,
    name: String(r.reviewer || "Customer").trim().split(/\s+/)[0],
    verified: Boolean(r.verified),
    date: String(r.date_created || "").slice(0, 10),
    productName: r.product_name || "",
  };
}

export async function fetchReviews({ productId, perPage = 20 } = {}) {
  const id = productId ? String(productId).replace(/^wc-/, "") : "";
  const q = id ? `product_id=${encodeURIComponent(id)}&` : "";
  const { data } = await getJson(`${WC_BASE}/products/reviews?${q}per_page=${perPage}&orderby=date_gmt&order=desc`);
  return (Array.isArray(data) ? data : []).map(mapReview);
}
