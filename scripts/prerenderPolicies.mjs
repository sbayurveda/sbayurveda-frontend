// Writes a real HTML file for every policy page (/policy/<id>), so a crawler
// reads the policy text itself rather than an empty app shell.
//
// Google Merchant Center checks the return policy page before accepting it.
// Until this ran, /policy/refund returned the site's generic title and no
// policy text at all until JavaScript executed — the same problem
// prerenderProducts.mjs solves for product pages. .htaccess serves
// dist/policy/<id>/index.html in preference to the app shell, so no config
// change is needed; React replaces the prerendered body when it mounts.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { escapeHtml } from "./prerenderProducts.mjs";
import { policies } from "../src/data/policies.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const DIST = join(HERE, "..", "dist");
const SITE = "https://sbayurveda.com";

/** Policy text → HTML: blank lines separate paragraphs, single newlines break lines. */
export function policyBodyHtml(title, content) {
  const paragraphs = String(content ?? "")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${block.split("\n").map(escapeHtml).join("<br />")}</p>`);
  return `<div id="prerendered-policy"><h1>${escapeHtml(title)}</h1>${paragraphs.join("")}</div>`;
}

export function policyDescription(content, limit = 160) {
  const text = String(content ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= limit) return text;
  return `${text.slice(0, limit).replace(/\s+\S*$/, "")}…`;
}

export function buildPolicyHtml(shell, id, policy) {
  const url = `${SITE}/policy/${id}`;
  const title = `${policy.title} | SB Ayurveda`;
  const description = policyDescription(policy.content);
  let html = shell;

  const swap = (pattern, replacement) => {
    html = pattern.test(html) ? html.replace(pattern, replacement) : html;
  };

  swap(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
  swap(/<meta name="description" content="[^"]*"\s*\/?>/,
       `<meta name="description" content="${escapeHtml(description)}" />`);
  swap(/<link rel="canonical" href="[^"]*"\s*\/?>/,
       `<link rel="canonical" href="${escapeHtml(url)}" />`);
  swap(/<meta property="og:title" content="[^"]*"\s*\/?>/,
       `<meta property="og:title" content="${escapeHtml(title)}" />`);
  swap(/<meta property="og:description" content="[^"]*"\s*\/?>/,
       `<meta property="og:description" content="${escapeHtml(description)}" />`);
  swap(/<meta property="og:url" content="[^"]*"\s*\/?>/,
       `<meta property="og:url" content="${escapeHtml(url)}" />`);

  html = html.replace(/(<div id="root">)(\s*)(<\/div>)/, `$1${policyBodyHtml(policy.title, policy.content)}$3`);
  return html;
}

function main() {
  const shellPath = join(DIST, "index.html");
  if (!existsSync(shellPath)) {
    console.warn("Policy prerender: no dist/index.html — run after vite build.");
    return;
  }
  const shell = readFileSync(shellPath, "utf8");
  let written = 0;
  for (const [id, policy] of Object.entries(policies)) {
    const dir = join(DIST, "policy", id);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.html"), buildPolicyHtml(shell, id, policy));
    written += 1;
  }
  console.log(`Policy prerender: wrote ${written} policy pages.`);
}

if (process.argv[1] && process.argv[1].endsWith("prerenderPolicies.mjs")) {
  main();
}
