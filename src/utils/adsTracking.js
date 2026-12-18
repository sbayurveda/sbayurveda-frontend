// Google Ads purchase tracking, and shop events for Google Analytics.
//
// The Google tag itself is loaded in index.html, so every page (including the
// prerendered product and policy pages built from it) carries it. This file
// only reports a completed order.
//
// Nothing here may ever break checkout. The tag can be blocked by an ad
// blocker, fail to load, or be missing entirely; in every case the order
// confirmation still shows, so every call is wrapped and failures are ignored.

export const GOOGLE_ADS_ID = "AW-18030336066";
export const ANALYTICS_ID = "G-5XL03BG0C7";

// The conversion label from Google Ads → Goals → Conversions → Purchase →
// "Tag setup" → "Use Google tag" (the part after the slash in send_to,
// e.g. AW-18030336066/AbC-D_efG). Until it is filled in, the generic
// `purchase` event is still sent, but no Google Ads conversion is counted.
export const PURCHASE_CONVERSION_LABEL = "XFUpCIn8nMQcEMKwxJVD";

const SENT_KEY = "sba-ads-purchases-sent";

function alreadySent(orderId) {
  try {
    const sent = JSON.parse(localStorage.getItem(SENT_KEY) || "[]");
    return Array.isArray(sent) && sent.includes(orderId);
  } catch {
    return false;
  }
}

function markSent(orderId) {
  try {
    const sent = JSON.parse(localStorage.getItem(SENT_KEY) || "[]");
    const next = [...(Array.isArray(sent) ? sent : []), orderId].slice(-50);
    localStorage.setItem(SENT_KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: the transaction_id still lets Google drop a duplicate.
  }
}

/**
 * Report one completed order to Google Ads. Returns true if anything was sent.
 * `gtag` is injectable for tests; in the browser it is window.gtag.
 */
export function trackPurchase({ orderId, value, items = [], payment } = {}, gtag = globalThis.window?.gtag) {
  try {
    const id = String(orderId || "").trim();
    const amount = Number(value);
    if (!id || !Number.isFinite(amount) || amount <= 0) return false;
    if (typeof gtag !== "function") return false;
    if (alreadySent(id)) return false;

    gtag("event", "purchase", {
      transaction_id: id,
      value: amount,
      currency: "INR",
      payment_type: payment || undefined,
      items: items.map((i) => ({ item_name: i.name, quantity: Number(i.qty) || 1, price: Number(i.price) || 0 })),
    });
    if (PURCHASE_CONVERSION_LABEL) {
      gtag("event", "conversion", {
        send_to: `${GOOGLE_ADS_ID}/${PURCHASE_CONVERSION_LABEL}`,
        value: amount,
        currency: "INR",
        transaction_id: id,
      });
    }
    markSent(id);
    return true;
  } catch {
    return false;
  }
}

// Shop steps for Google Analytics, for information only: Google Ads does not
// count them as results. Like everything here, a failure is ignored.
const asItem = (p, qty) => ({
  item_id: String(p.id ?? ""),
  item_name: p.name,
  item_brand: p.brand || undefined,
  price: Number(p.price) || 0,
  quantity: Number(qty) || 1,
});

export function trackAddToCart(product, qty = 1, gtag = globalThis.window?.gtag) {
  try {
    if (typeof gtag !== "function" || !product) return false;
    const item = asItem(product, qty);
    gtag("event", "add_to_cart", { send_to: ANALYTICS_ID, currency: "INR", value: item.price * item.quantity, items: [item] });
    return true;
  } catch {
    return false;
  }
}

export function trackBeginCheckout(items = [], value, gtag = globalThis.window?.gtag) {
  try {
    if (typeof gtag !== "function" || items.length === 0) return false;
    gtag("event", "begin_checkout", { send_to: ANALYTICS_ID, currency: "INR", value: Number(value) || 0, items: items.map((i) => asItem(i, i.qty)) });
    return true;
  } catch {
    return false;
  }
}
