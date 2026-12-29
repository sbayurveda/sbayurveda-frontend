// Client for the checkout bridge server (sb-ayurveda-server) that creates
// real Razorpay payments and real WooCommerce orders. Configured via
// VITE_API_BASE_URL at build time — until that's set, isBridgeConfigured()
// is false and Checkout.jsx falls back to a simulated order (clearly labeled
// as such) instead of pretending to process a real payment.

const API_BASE = import.meta.env.VITE_API_BASE_URL;

export function isBridgeConfigured() {
  return Boolean(API_BASE);
}

// Cookies go along only once the server has said it offers sign-in. A browser
// blocks such a request outright if the server isn't expecting it, and that
// would include placing an order.
let withCookie = false;

async function postJson(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    ...(withCookie ? { credentials: "include" } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong. Please try again."), { status: res.status });
  return data;
}

async function getJson(path) {
  const res = await fetch(`${API_BASE}${path}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Couldn't load this right now.");
  return data;
}

// These forward whatever they're given rather than naming each field.
//
// They used to destructure a fixed list, which silently dropped anything added
// later: `customer` and `attribution` were being passed in from Checkout but
// never left the browser. That meant the server had no delivery address saved
// when a payment started, so Razorpay's webhook could not create the order for
// a customer who never returned from their UPI app — the exact failure the
// webhook exists to prevent — and order attribution was never recorded either.
export function createPayment(payload) {
  return postJson("/api/create-payment", payload);
}

export function verifyPayment(payload) {
  return postJson("/api/verify-payment", payload);
}

// Asks the server to text a code before a COD order. `required: false` means
// place the order without one, and that is also the answer to every failure:
// a broken SMS service must never cost a sale. The server marks such an order
// as not verified.
export async function requestCodOtp(payload) {
  try {
    const res = await fetch(`${API_BASE}/api/cod-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout?.(25000),
    });
    const data = await res.json();
    return res.ok && data.required ? data : { required: false };
  } catch {
    return { required: false };
  }
}

export function placeCodOrder(payload) {
  return postJson("/api/cod-order", payload);
}

// Real, current status of an order straight from WooCommerce — used to keep
// "My Orders" accurate instead of frozen at whatever status checkout set.
// `contact` (the phone or email used on that order) is required — the server
// won't return order details without it, since order IDs are guessable.
export function getOrderStatus(orderId, contact) {
  return getJson(`/api/order/${encodeURIComponent(orderId)}?contact=${encodeURIComponent(contact)}`);
}

// The offer to pay a COD order online. Null means there is nothing to offer,
// which is also the answer to any failure: the order is placed either way.
export async function getPayLink(orderId, phone) {
  try {
    const offer = await postJson(`/api/order/${encodeURIComponent(orderId)}/pay-link`, { phone });
    return offer.available && /^https:\/\//.test(offer.url) ? offer : null;
  } catch {
    return null;
  }
}

// Asks the server to check with Razorpay whether a link has been paid.
export function confirmPayLink(id) {
  return postJson("/api/pay-link/confirm", { id });
}

// Turns the code in our SMS link into the payment page, if it can still be paid.
export function openPayLink(p) {
  return postJson("/api/pay-link/open", { p });
}

// The signed-in customer, or null when sign-in isn't offered or can't be reached.
export async function getAccount() {
  if (!API_BASE) return null;
  try {
    const res = await fetch(`${API_BASE}/api/account`, { credentials: "include" });
    const data = await res.json();
    withCookie = Boolean(res.ok && data.on);
    return withCookie ? data : null;
  } catch {
    return null;
  }
}

export const sendLoginCode = (to) => postJson("/api/account/otp", { to });
export const verifyLoginCode = (payload) => postJson("/api/account/verify", payload);
export const signOut = () => postJson("/api/account/logout", {});
// My Account changes. Each answers with the whole account as now stored.
export const saveAccountName = (name) => postJson("/api/account/name", { name });
export const saveAccountAddress = (address) => postJson("/api/account/addresses", address);
export const deleteAccountAddress = (id) => postJson(`/api/account/addresses/${encodeURIComponent(id)}/delete`, {});
// The payment page for a COD order in My Account, made when they tap Pay.
export const accountPayLink = (orderId) => postJson(`/api/account/orders/${encodeURIComponent(orderId)}/pay`, {});

// A mobile number typed at checkout, with the basket, so the server can send
// one reminder if the order isn't finished. Never waits and never fails loudly.
export function reportCheckout(phone, items) {
  if (!API_BASE) return;
  fetch(`${API_BASE}/api/checkout-started`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone, items: items.map((i) => ({ id: i.id, qty: i.qty })) }),
    keepalive: true,
  }).catch(() => {});
}

// Product id -> ids of products often in the same order. Asked once per visit.
let together = null;
export function getBoughtTogether() {
  if (!API_BASE) return Promise.resolve({});
  together ??= fetch(`${API_BASE}/api/bought-together`)
    .then((res) => (res.ok ? res.json() : {}))
    .then((d) => d.together || {})
    .catch(() => { together = null; return {}; });
  return together;
}

// Counts a tap on "Add all to cart" in the bought-together box, for the admin report.
export function countTogetherAdd() {
  if (!API_BASE) return;
  fetch(`${API_BASE}/api/bought-together/added`, { method: "POST", keepalive: true }).catch(() => {});
}

// The answer a past customer gives on /email-offers, from the link in our email.
export const saveOffersConsent = (payload) => postJson("/api/offers/consent", payload);
export const getReviewOrder = (o, t) => getJson(`/api/reviews/order?o=${encodeURIComponent(o)}&t=${encodeURIComponent(t)}`);
export const saveReview = (payload) => postJson("/api/reviews", payload);
