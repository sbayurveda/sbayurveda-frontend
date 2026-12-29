// Best-effort inference of our health-concern taxonomy (immunity, hair-care,
// diabetes, joint-pain, mens-health, womens-health, digestive, general) from a
// WooCommerce product's name/description text.
//
// WooCommerce categories are mostly empty for this catalogue, so the concern is
// worked out here. Three sources, in order of trust:
//
//   1. A hand-approved category for the product id (categoryOverrides.json).
//   2. The description's "Traditionally used for:" line, when it has one. That
//      line states what the product is for. The rest of the description lists
//      ingredients, and ingredient names trip the keywords ("Amalaki" reads as
//      immunity, "Yashtimadhu" and "jaggery or sugar" read as diabetes), so the
//      rest is not read at all for these products.
//   3. Otherwise the name and full description, as before.
//
// For the used-for line, concerns are ordered by where they first appear, so
// the primary use comes first. Products default to "general" when nothing matches.

import overrides from "../data/categoryOverrides.json";

const KEYWORDS = {
  immunity: [
    "immun", "chyawanprash", "chyavanprash", "giloy", "guduchi", "tulsi",
    "kadha", "kwath", "amla", "amalaki", "rasayana", "resistance", "vati",
    "respiratory", "cough",
  ],
  "hair-care": [
    "hair", "bhringraj", "kesh", "scalp", "dandruff", "skin", "face",
    "soap", "wash", "multani", "aloe vera", "complexion", "wrinkle", "tan",
  ],
  diabetes: [
    "diabet", "madhu", "sugar", "karela", "jamun", "gluco", "madhumeha",
  ],
  "joint-pain": [
    "joint", "pain relief", "arthrit", "sandhi", "nirgundi", "mahanarayan",
    "backache", "back pain", "knee", "rheumat", "gout", "sciatica",
    "muscular pain", "sciatic", "nerve", "muscle", "sprain",
  ],
  "mens-health": [
    "musli", "shilajit", "confido", "stamina", "vigor", "vigour",
    "testosterone", "spermatogenesis", "vajikaran", "men's",
  ],
  "womens-health": [
    "shatavari", "evecare", "menstru", "pcod", "pcos", "ashoka", "lodhra",
    "uterine", "leucorrhoea", "women", "gynec",
  ],
  digestive: [
    "digest", "churna", "hing", "triphala", "pudin", "ajwain", "acidity",
    "gas relief", "stomach", "kashayam", "appetite", "constipation",
    "laxative", "carminative", "bowel", "anorectal", "gastric", "liver",
  ],
};

const CONCERNS = new Set([...Object.keys(KEYWORDS), "general"]);

function stripHtml(html = "") {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function normalise(text) {
  return text
    .replace(/&#8217;|&#8216;|&#039;|[’‘]/g, "'")
    .toLowerCase();
}

// First position of a keyword in the text, or -1. "men's" must never match the
// tail of "women's". With wordStart, every keyword must begin a word, so "hing"
// does not fire inside "including" or "tan" inside "constant".
function firstIndex(text, kw, wordStart) {
  if (wordStart || kw === "men's") {
    const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = new RegExp(`(^|[^a-z])${esc}`).exec(text);
    return m ? m.index + m[1].length : -1;
  }
  return text.indexOf(kw);
}

function match(text, { byPosition = true, wordStart = true } = {}) {
  const found = [];
  for (const [concern, keywords] of Object.entries(KEYWORDS)) {
    const positions = keywords.map((kw) => firstIndex(text, kw, wordStart)).filter((i) => i >= 0);
    if (positions.length) found.push([Math.min(...positions), concern]);
  }
  if (byPosition) found.sort((a, b) => a[0] - b[0]);
  return found.map(([, concern]) => concern);
}

export function usedForLine(description = "") {
  const m = /Traditionally used for:\s*(?:<\/strong>)?([\s\S]*?)<\/p>/i.exec(description);
  return m ? stripHtml(m[1]) : "";
}

export function inferHealthConcerns(name, description = "", shortDescription = "", id) {
  const override = id != null ? overrides[String(id)] : undefined;
  if (override && CONCERNS.has(override)) return [override];

  const usedFor = usedForLine(description);
  if (usedFor) {
    const byUse = match(normalise(usedFor));
    if (byUse.length) return byUse;
    const byName = match(normalise(String(name || "")));
    return byName.length ? byName : ["general"];
  }

  // Unchanged behaviour for products without a used-for line: taxonomy order.
  const matches = match(normalise(`${name} ${stripHtml(shortDescription)} ${stripHtml(description)}`), { byPosition: false, wordStart: false });
  return matches.length > 0 ? matches : ["general"];
}
