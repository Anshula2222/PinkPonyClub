// Pink Pony Club data pipeline.
// Pulls REAL products (+ images) from Open Beauty Facts and REAL crowd-sourced prices from Open Prices,
// joins them by barcode, labels gender-marketing, and writes data/real-data.js for the browser app.
//
//   node scripts/fetch-data.mjs            (needs Node 18+, internet)
//
// Open Beauty Facts / Open Prices data is licensed ODbL (credit: Open Food Facts contributors).
// Be polite: search endpoints are rate limited (~10/min), so we pace requests.

import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "real-data.js");
const UA = "PinkPonyClub-hackathon/0.1 (open-source minihackathon project)";
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- categories we care about (OBF category tags) -> friendly group names
const CATEGORIES = [
  ["en:razors", "Razors"],
  ["en:razor-blades", "Razors"],
  ["en:shaving-foams", "Shaving"],
  ["en:shaving-gels", "Shaving"],
  ["en:deodorants", "Deodorant"],
  ["en:antiperspirants", "Deodorant"],
  ["en:shampoos", "Hair care"],
  ["en:conditioners", "Hair care"],
  ["en:shower-gels", "Body wash"],
  ["en:body-lotions", "Skin care"],
  ["en:face-creams", "Skin care"],
  ["en:sunscreens", "Skin care"],
  ["en:hand-creams", "Skin care"],
  ["en:hair-removal", "Razors"],
  ["en:perfumes", "Fragrance"],
  ["en:eau-de-toilette", "Fragrance"],
];
const PAGES_PER_CAT = 3;           // 100 products per page
const FIELDS = "code,product_name,generic_name,brands,quantity,categories_tags,labels_tags,image_front_small_url,image_front_url,countries_tags";

// ---- gender-marketing detection (multilingual keywords, whole-word) ----
const WOMEN = ["women","woman","womens","women's","femme","femmes","pour elle","for her","her","lady","ladies","girl","girls","feminine","féminin","feminin","kadın","kadin","damen","donna","mujer","mulher","femenino","dames","vrouw","she","venus","hers"];
const MEN = ["men","man","mens","men's","homme","hommes","pour lui","for him","him","male","boy","boys","masculine","masculin","erkek","herren","uomo","hombre","homem","masculino","heren","mannen","his"];
const wordRe = list => new RegExp("(^|[^\\p{L}])(" + list.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")([^\\p{L}]|$)", "iu");
const womenRe = wordRe(WOMEN), menRe = wordRe(MEN);

function genderOf(p) {
  const tags = (p.categories_tags || []).concat(p.labels_tags || []).join(" ").toLowerCase();
  const text = [p.product_name, p.generic_name, p.brands, tags].join(" ");
  const w = womenRe.test(text) || /women|femme|female/.test(tags);
  const m = menRe.test(text) || /(^|[ :-])men(-s)?([ -]|$)|homme|male-/.test(tags);
  if (w && !m) return "women";
  if (m && !w) return "men";
  return "neutral";
}

// ---- quantity parsing -> {base, type:'vol'|'mass'|'count'}
function parseQty(q) {
  if (!q) return null;
  const s = q.toLowerCase().replace(",", ".");
  let mult = 1;
  const mm = s.match(/(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)/);
  if (mm) { mult = +mm[1]; }
  const m = s.match(/(\d+(?:\.\d+)?)\s*(fl\.?\s?oz|ml|cl|l|kg|g|oz)\b/);
  if (m) {
    let v = +m[1] * (mm ? 1 : 1), u = m[2].replace(/[.\s]/g, "");
    if (mm) v = +mm[2];
    const table = { ml: [1, "vol"], cl: [10, "vol"], l: [1000, "vol"], floz: [29.57, "vol"], g: [1, "mass"], kg: [1000, "mass"], oz: [28.35, "mass"] };
    const [f, type] = table[u];
    return { base: +(v * f * mult).toFixed(2), type };
  }
  const c = s.match(/(\d+)\s*(pcs|pieces|piece|units|unit|st|stk|pk|pack|cartridges|blades|razors|x)\b/);
  if (c) return { base: +c[1], type: "count" };
  return null;
}

async function getJson(url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA } });
      if (r.status === 429 || r.status >= 500) { await sleep(8000 * (i + 1)); continue; }
      if (!r.ok) throw new Error(r.status + " " + url);
      return await r.json();
    } catch (e) { if (i === tries - 1) throw e; await sleep(4000); }
  }
}

// ---- 1. products from Open Beauty Facts
const products = new Map();
for (const [tag, group] of CATEGORIES) {
  for (let page = 1; page <= PAGES_PER_CAT; page++) {
    const url = `https://world.openbeautyfacts.org/api/v2/search?categories_tags=${encodeURIComponent(tag)}&page_size=100&page=${page}&fields=${FIELDS}`;
    let d;
    try { d = await getJson(url); } catch (e) { console.warn("skip", tag, page, e.message); break; }
    const items = d.products || [];
    console.log(`OBF ${tag} p${page}: ${items.length} (of ${d.count})`);
    for (const p of items) {
      const name = (p.product_name || p.generic_name || "").trim();
      if (!name || !p.code || products.has(p.code)) continue;
      products.set(p.code, {
        code: p.code, name, brand: (p.brands || "").split(",")[0].trim(),
        qty: (p.quantity || "").trim(), q: parseQty(p.quantity),
        cat: group, tags: (p.categories_tags || []).map(t => t.replace(/^\w\w:/, "")).slice(0, 8),
        img: p.image_front_small_url || p.image_front_url || "",
        country: (p.countries_tags || [])[0]?.replace(/^\w\w:/, "") || "", us: (p.countries_tags || []).includes("en:united-states"),
        gender: genderOf(p),
      });
    }
    if (items.length < 100) break;
    await sleep(6500); // stay under search rate limit
  }
}
console.log("products:", products.size);

// ---- 2. REAL prices from Open Prices (crowd-sourced receipts/shelf photos), all OBF-sourced products
const priceByCode = new Map();
let pricesSeen = 0;
for (let page = 1; page <= 80; page++) {
  let d;
  try { d = await getJson(`https://prices.openfoodfacts.org/api/v1/prices?product__source=obf&size=100&page=${page}&order_by=-date`); }
  catch (e) { console.warn("prices stop:", e.message); break; }
  for (const it of d.items || []) {
    pricesSeen++;
    if (!it.product_code || it.price == null || it.price_is_discounted) continue;
    const k = it.product_code;
    if (!priceByCode.has(k)) priceByCode.set(k, []);
    priceByCode.get(k).push({ price: it.price, currency: it.currency, date: it.date, per: it.price_per || "UNIT" });
  }
  if (page >= (d.pages || 1)) break;
  await sleep(400);
}
console.log("prices seen:", pricesSeen, "products with prices:", priceByCode.size);

// Prices for products not already in our category pull: fetch product records by barcode, 50 per request.
const guessCat = t => /razor|blade|shav|hair-removal|epilat/.test(t) ? "Razors" : /deodor|antiperspir/.test(t) ? "Deodorant"
  : /shampoo|conditioner|hair/.test(t) ? "Hair care" : /shower|body-wash|bath/.test(t) ? "Body wash"
  : /cream|lotion|sun|moistur|serum|skin|face|hand|lip|makeup|cosmetic/.test(t) ? "Skin care" : /parfum|perfume|eau-de|cologne/.test(t) ? "Fragrance" : "Other";
// ---- 1b. US-focused passes: more products sold in the United States, plus US women-marketed products
const mk = (p, group) => {
  const name = (p.product_name || p.generic_name || "").trim(); if (!name || !p.code) return null;
  const tags = (p.categories_tags || []).map(t => t.replace(/^\w\w:/, ""));
  return { code: p.code, name, brand: (p.brands || "").split(",")[0].trim(), qty: (p.quantity || "").trim(), q: parseQty(p.quantity),
    cat: group || guessCat(tags.join(" ") + " " + name.toLowerCase()), tags: tags.slice(0, 8), img: p.image_front_small_url || p.image_front_url || "",
    country: "united-states", us: true, gender: genderOf(p) };
};
const addUS = (items, group) => { let n = 0; for (const p of items) { const r = mk(p, group); if (!r) continue; const old = products.get(r.code); if (old) { old.us = true; } else { products.set(r.code, r); n++; } } return n; };
for (const [tag, group] of CATEGORIES) {
  for (let page = 1; page <= 2; page++) {
    try {
      const d = await getJson(`https://world.openbeautyfacts.org/api/v2/search?categories_tags=${encodeURIComponent(tag)}&countries_tags=en:united-states&page_size=100&page=${page}&fields=${FIELDS}`);
      const n = addUS(d.products || [], group); console.log(`US ${tag} p${page}: ${(d.products || []).length} (+${n} new)`);
      if ((d.products || []).length < 100) break;
    } catch (e) { console.warn("US skip", tag, e.message); break; }
    await sleep(6500);
  }
  await sleep(6500);
}
for (const term of ["women", "for her", "lady", "girls", "feminine", "venus", "secret", "dove", "olay", "nivea", "shea", "rose"]) {
  try {
    const d = await getJson(`https://world.openbeautyfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(term)}&tagtype_0=countries&tag_contains_0=contains&tag_0=united-states&search_simple=1&action=process&json=1&page_size=100&fields=${FIELDS}`);
    const n = addUS(d.products || []); console.log(`US term "${term}": ${(d.products || []).length} (+${n} new)`);
  } catch (e) { console.warn("US term skip", term, e.message); }
  await sleep(6500);
}
console.log("products after US passes:", products.size, "US:", [...products.values()].filter(p => p.us).length);

const missing = [...priceByCode.keys()].filter(c => !products.has(c));
console.log("fetching", missing.length, "price-bearing products by barcode (batched)");
for (let i = 0; i < missing.length; i += 50) {
  const batch = missing.slice(i, i + 50);
  try {
    const d = await getJson(`https://world.openbeautyfacts.org/api/v2/search?code=${batch.join(",")}&page_size=50&fields=${FIELDS}`);
    for (const p of d.products || []) {
      const name = (p.product_name || p.generic_name || "").trim(); if (!name) continue;
      const tags = (p.categories_tags || []).map(t => t.replace(/^\w\w:/, ""));
      products.set(p.code, {
        code: p.code, name, brand: (p.brands || "").split(",")[0].trim(), qty: (p.quantity || "").trim(), q: parseQty(p.quantity),
        cat: guessCat(tags.join(" ") + " " + name.toLowerCase()), tags: tags.slice(0, 8),
        img: p.image_front_small_url || p.image_front_url || "", country: (p.countries_tags || [])[0]?.replace(/^\w\w:/, "") || "", us: (p.countries_tags || []).includes("en:united-states"),
        gender: genderOf(p),
      });
    }
  } catch (e) { console.warn("batch failed", i, e.message); }
  if ((i / 50) % 10 === 0) console.log(`  ${Math.min(i + 50, missing.length)}/${missing.length}`);
  await sleep(1500);
}

// ---- 3. join: median price per product (single currency = most common)
const median = a => { const s = [...a].sort((x, y) => x - y); const h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
let withPrice = 0;
for (const [code, list] of priceByCode) {
  const p = products.get(code); if (!p) continue;
  const unitOnly = list.filter(x => x.per === "UNIT");
  if (!unitOnly.length) continue;
  const cur = unitOnly.some(x => x.currency === "USD") ? "USD" : Object.entries(unitOnly.reduce((m, x) => (m[x.currency] = (m[x.currency] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1])[0][0];
  const same = unitOnly.filter(x => x.currency === cur);
  p.price = +median(same.map(x => x.price)).toFixed(2); p.currency = cur; p.priceN = same.length; p.priceDate = same.map(x => x.date).sort().pop();
  withPrice++;
}

const arr = [...products.values()].filter(p => p.img || p.price);
const stats = { total: arr.length, withPrice, us: arr.filter(p => p.us).length, usPriced: arr.filter(p => p.us && p.price).length, women: arr.filter(p => p.gender === "women").length, men: arr.filter(p => p.gender === "men").length };
console.log("final:", stats);

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, "// GENERATED by scripts/fetch-data.mjs — real data from Open Beauty Facts + Open Prices (ODbL)\nwindow.PPC_DATA = " +
  JSON.stringify({ meta: { fetchedAt: new Date().toISOString(), sources: ["Open Beauty Facts", "Open Prices"], ...stats }, products: arr }) + ";\n");
console.log("wrote", OUT);
