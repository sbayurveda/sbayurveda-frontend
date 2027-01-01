// A banner that shows only between two moments, ahead of the usual set. Once
// the window closes the homepage goes back to the normal banners by itself,
// so nobody has to remember to take it down. Times are IST.
const SEASONAL_SLIDES = [
  {
    src: "/banners/new-year-2027.jpg",
    alt: "Happy New Year 2027 — Free Delivery on orders above ₹799, Cash on Delivery, same day dispatch",
    to: "/offers",
    from: "2027-01-01T00:00:00+05:30",
    until: "2027-01-05T00:00:00+05:30",
  },
];

export function activeSeasonal(now = new Date()) {
  const t = now.getTime();
  return SEASONAL_SLIDES.filter((s) => t >= Date.parse(s.from) && t < Date.parse(s.until)).map(
    ({ src, alt, to }) => ({ src, alt, to }),
  );
}
