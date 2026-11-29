import { describe, it, expect } from "vitest";
import { policyBodyHtml, policyDescription, buildPolicyHtml } from "./prerenderPolicies.mjs";

const SHELL = `<!doctype html>
<html lang="en">
  <head>
    <title>Buy Authentic Ayurvedic Products Online | SB Ayurveda</title>
    <meta name="description" content="Buy authentic Ayurvedic products online." />
    <link rel="canonical" href="https://sbayurveda.com/" />
    <meta property="og:title" content="SB Ayurveda" />
    <meta property="og:description" content="Genuine Ayurvedic products." />
    <meta property="og:url" content="https://sbayurveda.com/" />
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

const POLICY = {
  title: "Returns & Refunds",
  content: "First paragraph.\n\nHeading\nLine one <b>\nLine two",
};

describe("policyBodyHtml", () => {
  it("splits paragraphs on blank lines and breaks single newlines", () => {
    const html = policyBodyHtml(POLICY.title, POLICY.content);
    expect(html).toContain("<h1>Returns &amp; Refunds</h1>");
    expect(html).toContain("<p>First paragraph.</p>");
    expect(html).toContain("<p>Heading<br />Line one &lt;b&gt;<br />Line two</p>");
  });
});

describe("policyDescription", () => {
  it("collapses whitespace and cuts on a word boundary", () => {
    const d = policyDescription("word ".repeat(60), 20);
    expect(d.endsWith("…")).toBe(true);
    expect(d).not.toMatch(/\s{2}/);
  });
});

describe("buildPolicyHtml", () => {
  it("puts the policy's own title, canonical and text into the page", () => {
    const html = buildPolicyHtml(SHELL, "refund", POLICY);
    expect(html).toContain("<title>Returns &amp; Refunds | SB Ayurveda</title>");
    expect(html).toContain('<link rel="canonical" href="https://sbayurveda.com/policy/refund" />');
    expect(html).toContain('<meta property="og:url" content="https://sbayurveda.com/policy/refund" />');
    expect(html).toContain('<div id="root"><div id="prerendered-policy">');
    expect(html).not.toContain("Buy Authentic Ayurvedic Products Online");
  });
});
