// Pink Pony Club — UI + game logic. No ML: the "Pink Tax Files" twins are hard-coded from documented sources.
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const today = () => new Date().toISOString().slice(0, 10);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const pick = a => a[(Math.random() * a.length) | 0];
  const norm = s => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");
  const SYM = { USD: "$", EUR: "€", GBP: "£", CHF: "CHF ", CAD: "C$", AUD: "A$", TRY: "₺", SEK: "kr ", NOK: "kr ", PLN: "zł " };
  const money = (n, cur = "USD") => (SYM[cur] ?? cur + " ") + n.toFixed(2);

  // ================================================================ HARD-CODED CASE FILES
  // Every number below is quoted from the cited source. "pair" = real prices for that exact pair;
  // "category" = the study's average premium for that product type (the exact pair's prices weren't published).
  const NYC = "NYC Dept. of Consumer Affairs, “From Cradle to Cane” (Dec 2015)";
  const EXAMPLES = [
    { id: "schick", icon: "🪒", cat: "Razors", basis: "category", premium: .11,
      pink: { name: "Schick Hydro Silk for Women cartridges" }, twin: { name: "Schick Hydro 5 refill cartridges" },
      where: "Walgreens, 11/18/2015", src: NYC + ", Fig. 6", stat: "Study average, 18 razor-cartridge pairs: women's $17.30 vs men's $15.61 (+11%)." },
    { id: "vo5", icon: "🧴", cat: "Hair care", basis: "category", premium: .48,
      pink: { name: "Alberto VO5 2-in-1 Moisturizing Shampoo + Conditioner" }, twin: { name: "Alberto VO5 Men's 3-in-1 Shampoo, Conditioner & Body Wash (Ocean Surge)" },
      where: "Walgreens, 10/02/2015", src: NYC + ", Fig. 7", stat: "Study average, 16 shampoo/conditioner pairs: women's $8.39 vs men's $5.68 (+48%), the biggest gap in the study." },
    { id: "deo", icon: "🧼", cat: "Deodorant", basis: "category", premium: .03,
      pink: { name: "Women's deodorant stick (2.6 oz)" }, twin: { name: "Men's deodorant stick (about 2.7–3.25 oz)" },
      where: "pairs across NYC retailers, 2015", src: NYC + ", Table 5; sizes per a Consumer Reports surveyor on Texas Standard", stat: "Study average, 20 deodorant pairs: women's $4.91 vs men's $4.75 (+3%). The women's stick is often smaller at the same price, so the unit-price gap can be bigger." },
    { id: "razors", icon: "🪒", cat: "Razors", basis: "category", premium: .11,
      pink: { name: "Women's disposable razors" }, twin: { name: "Men's disposable razors" },
      where: "NYC retailers, 2015", src: NYC + ", Table 5", stat: "Study average, 20 razor pairs: women's $8.90 vs men's $7.99 (+11%)." },
    { id: "lotion", icon: "🧴", cat: "Skin care", basis: "category", premium: .11,
      pink: { name: "Women's lotion" }, twin: { name: "Men's lotion" },
      where: "NYC retailers, 2015", src: NYC + ", Table 5", stat: "Study average, 10 lotion pairs: women's $8.25 vs men's $7.43 (+11%)." },
    { id: "wash", icon: "🧼", cat: "Body wash", basis: "category", premium: .06,
      pink: { name: "Women's body wash" }, twin: { name: "Men's body wash" },
      where: "NYC retailers, 2015", src: NYC + ", Table 5", stat: "Study average, 18 body-wash pairs: women's $5.70 vs men's $5.40 (+6%)." },
  ];
  const CAT_BARS = [["Hair care", .48], ["Razors", .11], ["Razor cartridges", .11], ["Lotion", .11], ["Body wash", .06], ["Deodorant", .03], ["Shaving cream", -.04]]; // NYC DCA Table 5
  const SOURCES = [
    ["NYC DCA press release (Dec 18, 2015)", "https://www.nyc.gov/office-of-the-mayor/news/953-15/city-releases-gender-pricing-study---from-cradle-cane-cost-being-female-consumer-"],
    ["TIME: “Pink Tax” study Q&A (Mar 2016)", "https://time.com/4245619/pink-tax-study/"],
    ["Kellogg Insight: why products for women sometimes cost more", "https://insight.kellogg.northwestern.edu/article/products-marketed-to-women"],
    ["Texas Standard: toiletries marketed to women", "https://www.texasstandard.org/stories/pink-tax-toiletry-items-grocery-shopping-deoderant-razors/"]];

  // ================================================================ state
  const KEY = "ppc.v3";
  const S = Object.assign({ name: "", xp: 0, days: [], swaps: [], ratings: {}, posts: [], upvoted: [], seedUp: {}, prices: {}, priceAdds: 0, market: "us" }, JSON.parse(localStorage.getItem(KEY) || "{}"));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast("Storage is full ♥ (try smaller photos)"); } };
  const me = () => S.name.trim() || "You";

  // Shelf data (real products pulled by scripts/fetch-data.mjs)
  const DATA = window.PPC_DATA, P = DATA ? DATA.products : [];
  let EXTRA = [];
  const isUS = p => p.us ?? /united-states/.test(p.country || "");
  const BEAUTY = new Set(["Razors", "Shaving", "Deodorant", "Hair care", "Body wash", "Skin care", "Fragrance"]); // beauty & toiletries only
  const allPool = () => P.concat(EXTRA).filter(p => BEAUTY.has(p.cat));
  const pool = () => S.market === "world" ? allPool() : allPool().filter(isUS);
  const byCode = c => allPool().find(p => p.code === c);
  const applyPrices = () => { for (const [c, v] of Object.entries(S.prices)) { const p = byCode(c); if (p) { p.price = v.price; p.currency = v.currency; p.userPrice = true; } } };
  applyPrices();
  // In US mode only USD prices count (Open Prices also holds shop prices from other countries).
  const hasPrice = p => p.price && (S.market === "world" || p.currency === "USD");
  const unitPrice = p => p.price && p.q ? p.price / p.q.base * (p.q.type === "count" ? 1 : 100) : null;
  const unitLabel = p => !p.q ? "" : p.q.type === "count" ? "per item" : p.q.type === "vol" ? "per 100 ml" : "per 100 g";

  // ================================================================ fx
  function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2400); }
  const cv = $("confetti"), cx = cv.getContext("2d"); let parts = [];
  function burst(n = 110) {
    cv.width = innerWidth; cv.height = innerHeight;
    const cols = ["#cc3d20", "#e27f2e", "#dfa440", "#ecc19a", "#e9b1c3", "#e26d6e", "#d63059", "#d2628a"];
    for (let i = 0; i < n; i++) parts.push({ x: innerWidth / 2, y: innerHeight / 3, vx: (Math.random() - .5) * 14, vy: -Math.random() * 13 - 3, r: 4 + Math.random() * 6, c: pick(cols), rot: Math.random() * 6, vr: (Math.random() - .5) * .4, heart: Math.random() < .35 });
    if (parts.length === n) requestAnimationFrame(tick);
  }
  function tick() {
    cx.clearRect(0, 0, cv.width, cv.height); parts = parts.filter(p => p.y < cv.height + 20);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += .35; p.vx *= .99; p.rot += p.vr;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c;
      if (p.heart) { cx.font = p.r * 3 + "px sans-serif"; cx.fillText("♥", -p.r, p.r); } else cx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.4);
      cx.restore();
    }
    if (parts.length) requestAnimationFrame(tick); else cx.clearRect(0, 0, cv.width, cv.height);
  }
  $("sparkles").innerHTML = Array.from({ length: 26 }, () => `<i style="left:${Math.random() * 100}%;font-size:${10 + Math.random() * 22}px;animation-duration:${14 + Math.random() * 22}s;animation-delay:-${Math.random() * 30}s">${pick(["✦", "✧", "♥", "❀", "✿"])}</i>`).join("");

  // ================================================================ XP / HUD
  const LEVELS = [{ n: "Foal", xp: 0 }, { n: "Pony", xp: 100 }, { n: "Pegasus", xp: 300 }, { n: "Unicorn", xp: 600 }, { n: "Alicorn Queen", xp: 1000 }];
  const levelOf = xp => LEVELS.reduce((a, l, i) => xp >= l.xp ? i : a, 0);
  const savedTotals = () => { const t = {}; for (const s of S.swaps) if (s.saved) t[s.currency] = (t[s.currency] || 0) + s.saved; return Object.entries(t).map(([c, v]) => money(v, c)).join(" + ") || "$0.00"; };
  function streak() {
    const d = new Set(S.days); let n = 0; const x = new Date();
    if (!d.has(x.toISOString().slice(0, 10))) x.setDate(x.getDate() - 1);
    while (d.has(x.toISOString().slice(0, 10))) { n++; x.setDate(x.getDate() - 1); }
    return n;
  }
  function hud() {
    const lv = levelOf(S.xp), cur = LEVELS[lv], nxt = LEVELS[lv + 1];
    $("levelName").textContent = `Lv ${lv + 1} · ${cur.n}`;
    $("xpFill").style.width = (nxt ? clamp((S.xp - cur.xp) / (nxt.xp - cur.xp), 0, 1) * 100 : 100) + "%";
    $("chips").innerHTML = `<span class="chip">✦ ${S.xp} XP${nxt ? ` · ${nxt.xp - S.xp} to ${nxt.n}` : " · max"}</span><span class="chip">♥ saved ${esc(savedTotals())}</span><span class="chip">❀ streak ${streak()}d</span>`;
  }
  function addXP(n, why) {
    const before = levelOf(S.xp); S.xp += n;
    if (!S.days.includes(today())) S.days.push(today());
    save(); hud();
    if (levelOf(S.xp) > before) { burst(220); toast(`Level up! You're a ${LEVELS[levelOf(S.xp)].n} ♥`); } else if (why) toast(`+${n} XP · ${why}`);
  }

  // ================================================================ shared bits
  const stars = (key, mine) => `<span class="stars" data-rate="${esc(key)}">${[1, 2, 3, 4, 5].map(i => `<span data-v="${i}" class="${i <= mine ? "on" : ""}">★</span>`).join("")}</span>`;
  const rinfo = (key, seed = {}) => { const r = Object.assign({}, seed, S.ratings[key] || {}), v = Object.values(r); return { avg: v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0, n: v.length, mine: (S.ratings[key] || {})[me()] || 0 }; };
  const thumb = (p, badge = "") => `<div class="thumb ${p.img ? "" : "ph"}"><div class="blob">${p.img ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(p.img)}" alt="" onerror="this.closest('.thumb').classList.add('ph');this.remove()">` : ""}</div>${badge}</div>`;
  const priceTxt = p => p.price ? `${money(p.price, p.currency)}${unitPrice(p) ? ` <small>· ${money(unitPrice(p), p.currency)} ${unitLabel(p)}</small>` : ""}` : "";
  const priceForm = p => `<span class="q-in"><input type="number" min="0" step="0.01" placeholder="price" data-pin="${esc(p.code)}"><select data-pcur="${esc(p.code)}">${["USD", "EUR", "GBP"].map(c => `<option ${c === (p.currency || "USD") ? "selected" : ""}>${c}</option>`).join("")}</select><button class="btn sm" data-addprice="${esc(p.code)}">Add</button></span>`;
  const pct = x => (x >= 0 ? "+" : "") + Math.round(x * 100) + "%";

  // ================================================================ FILES (hard-coded)
  const exPremium = e => e.basis === "pair" ? e.pink.price / e.twin.price - 1 : e.premium;
  function renderFiles() {
    const max = Math.max(...CAT_BARS.map(b => Math.abs(b[1])));
    $("gapbars").innerHTML = CAT_BARS.map(([n, v]) => `<div class="gap"><span>${n}</span><div class="track"><div class="fill" style="width:${clamp(Math.abs(v) / max, .05, 1) * 100}%;${v < 0 ? "background:linear-gradient(90deg,var(--l300),var(--l500))" : ""}"></div></div><span>${pct(v)}</span></div>`).join("");
    $("examples").innerHTML = EXAMPLES.map((e, i) => {
      const prem = exPremium(e), r = rinfo("ex:" + e.id), done = S.swaps.some(s => s.id === e.id);
      return `<article class="excard">
        <div class="exhead"><span class="exnum">${i + 1}</span><span class="tag">${esc(e.cat)}</span><span class="premium">${e.basis === "pair" ? (e.approx ? "≈ " : "") + pct(prem) : pct(prem) + " avg"}</span></div>
        <div class="vsrow">
          <div class="side pinkside"><div class="thumb"><div class="blob"><span class="emo">${e.icon}</span></div><span class="badge">PINK</span></div><b>${esc(e.pink.name)}</b>${e.pink.price ? `<div class="price">${money(e.pink.price)}</div>` : ""}</div>
          <div class="mid">vs</div>
          <div class="side twinside"><div class="thumb"><div class="blob"><span class="emo">${e.icon}</span></div><span class="badge twin">TWIN</span></div><b>${esc(e.twin.name)}</b>${e.twin.price ? `<div class="price">${e.approx ? "≈ " : ""}${money(e.twin.price)}</div>` : ""}</div>
        </div>
        <p class="evidence">${e.basis === "pair" ? `<b>Same-product pair</b> · ${esc(e.where)}.` : `<b>${esc(e.stat)}</b>`}</p>
        <p class="meta">${e.basis === "pair" ? "" : "Pair seen at " + esc(e.where) + " · "}Source: ${esc(e.src)}</p>
        <div class="exfoot">${stars("ex:" + e.id, r.mine)} <small class="meta">${r.n ? r.avg.toFixed(1) + " · " + r.n : "rate this swap"}</small>
          <button class="btn sm" data-exswap="${e.id}" ${done ? "disabled" : ""}>${done ? "✓ I'd swap" : "I'd buy the twin"}</button></div>
      </article>`;
    }).join("");
    $("reality").innerHTML = `<h3>Reality check: where it's <i>not</i> that simple</h3>
      <p class="sub">• NYC found women's versions cost more <b>42%</b> of the time, and men's cost more <b>18%</b> of the time. Shaving cream flips (women's about 4% cheaper).<br>
      • Category averages are averages. They don't prove that one particular pair had that exact gap.<br>
      • Later research (Moshary, Bhatia &amp; Tuchman) found the gap is mixed by category, and that women's and men's versions often differ in ingredients or size. Compare <b>unit price and ingredients</b> before you swap.<br>
      • Prices are from 2015–2016 sources and have moved since. Treat them as evidence the pattern exists, not as today's shelf prices.</p>
      <p class="meta">Sources: ${SOURCES.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(t)}</a>`).join(" · ")}</p>`;
  }

  // ================================================================ SHELF (real products)
  const H = { q: "", cat: "All", mode: "all", shown: 24 };
  const CATS = ["All", ...[...BEAUTY]];
  function pills() {
    $("marketPills").innerHTML = [["us", "US shelves ($)"], ["world", "World (local currency)"]].map(([k, l]) => `<button class="pill ${k === S.market ? "on" : ""}" data-market="${k}">${l}</button>`).join("");
    $("catPills").innerHTML = CATS.map(c => `<button class="pill ${c === H.cat ? "on" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("");
    $("modePills").innerHTML = [["all", "Everything"], ["pink", "Marketed to women"], ["priced", "Has real price"]].map(([k, l]) => `<button class="pill ${k === H.mode ? "on" : ""}" data-mode="${k}">${l}</button>`).join("");
  }
  function filtered() {
    const toks = norm(H.q).split(/[^a-z0-9]+/).filter(Boolean);
    let L = pool().filter(p => (H.cat === "All" || p.cat === H.cat) && (!toks.length || toks.every(t => norm(p.name + " " + p.brand + " " + p.cat + " " + p.tags.join(" ")).includes(t))));
    if (H.mode === "pink") L = L.filter(p => p.gender === "women");
    if (H.mode === "priced") L = L.filter(hasPrice);
    return L.sort((a, b) => ((hasPrice(b) ? 2 : 0) + (b.img ? 1 : 0)) - ((hasPrice(a) ? 2 : 0) + (a.img ? 1 : 0)));
  }
  function renderShelf() {
    if (!P.length) { $("grid").innerHTML = `<div class="card empty" style="grid-column:1/-1">No product data found. Run <code>node scripts/fetch-data.mjs</code> first.</div>`; $("more").style.display = "none"; return; }
    const base = pool(); $("shelfText").innerHTML = `<b>${base.length.toLocaleString()}</b> real products on ${S.market === "us" ? "US shelves" : "shelves worldwide"} · <b>${base.filter(hasPrice).length}</b> with real prices${S.market === "us" ? " in USD" : ""}.`;
    const L = filtered();
    $("grid").innerHTML = L.slice(0, H.shown).map(p => `<div class="pcard" data-open="${esc(p.code)}">${thumb(p, p.gender === "women" ? `<span class="badge">FOR WOMEN</span>` : "")}<div class="br">${esc(p.brand || p.cat)}</div><div class="nm">${esc(p.name)}</div>
      <div>${hasPrice(p) ? `<span class="price">${priceTxt(p)}</span>` : `<span class="noprice">no price yet · add one ♥</span>`}${p.qty ? ` <span class="noprice">${esc(p.qty)}</span>` : ""}</div></div>`).join("")
      || `<div class="card empty" style="grid-column:1/-1">Nothing matches. Try <b>Search live</b> ✦ or switch to World.</div>`;
    $("more").style.display = L.length > H.shown ? "" : "none";
  }
  $("q").oninput = e => { H.q = e.target.value; H.shown = 24; renderShelf(); };
  $("more").onclick = () => { H.shown += 24; renderShelf(); };

  const WOMEN_W = /\b(women|woman|femme|femmes|pour elle|for her|lady|ladies|girl|feminine|kadin|damen|donna|mujer|venus)\b/i, MEN_W = /\b(men|man|homme|hommes|pour lui|for him|male|boy|masculine|erkek|herren|uomo|hombre)\b/i;
  const guessCat = t => /razor|blade|shav/i.test(t) ? "Razors" : /deodor|antiperspir/i.test(t) ? "Deodorant" : /shampoo|condition|hair/i.test(t) ? "Hair care" : /shower|body wash|gel douche/i.test(t) ? "Body wash" : /cream|lotion|sun|moistur|serum/i.test(t) ? "Skin care" : /parfum|perfume|eau de/i.test(t) ? "Fragrance" : "Other";
  function parseQty(q) {
    const m = (q || "").toLowerCase().replace(",", ".").match(/(\d+(?:\.\d+)?)\s*(ml|cl|l|kg|g|oz)\b/); if (!m) return null;
    const f = { ml: [1, "vol"], cl: [10, "vol"], l: [1000, "vol"], g: [1, "mass"], kg: [1000, "mass"], oz: [28.35, "mass"] }[m[2]]; return { base: +m[1] * f[0], type: f[1] };
  }
  $("live").onclick = async () => {
    const term = $("q").value.trim(); if (!term) return toast("Type something to search first ✦");
    $("live").disabled = true; $("liveNote").textContent = "Asking Open Beauty Facts…";
    try {
      const usOnly = S.market === "us" ? "&tagtype_0=countries&tag_contains_0=contains&tag_0=united-states" : "";
      const r = await fetch(`https://world.openbeautyfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(term)}${usOnly}&search_simple=1&action=process&json=1&page_size=40&fields=code,product_name,brands,quantity,categories_tags,labels_tags,image_front_small_url,countries_tags`);
      const d = await r.json(); let added = 0;
      for (const x of d.products || []) {
        const name = (x.product_name || "").trim(); if (!name || allPool().some(p => p.code === x.code)) continue;
        const text = [name, x.brands, (x.categories_tags || []).join(" ")].join(" ");
        const g = WOMEN_W.test(text) && !MEN_W.test(text) ? "women" : MEN_W.test(text) && !WOMEN_W.test(text) ? "men" : "neutral";
        EXTRA.push({ code: x.code, name, brand: (x.brands || "").split(",")[0], qty: x.quantity || "", q: parseQty(x.quantity), cat: guessCat(text), tags: (x.categories_tags || []).map(t => t.replace(/^\w\w:/, "")).slice(0, 8), img: x.image_front_small_url || "", gender: g, us: (x.countries_tags || []).includes("en:united-states") });
        added++;
      }
      applyPrices(); $("liveNote").textContent = `Live: found ${d.count ?? 0} on Open Beauty Facts, added ${added} new to your session.`;
      if (added) addXP(5, `discovered ${added} products`); H.shown = 24; renderShelf();
    } catch { $("liveNote").textContent = "Couldn't reach Open Beauty Facts right now. Try again in a minute."; }
    $("live").disabled = false;
  };

  // product modal
  let M = null;
  const closeModal = () => { $("modal").classList.remove("open"); M = null; };
  $("modalClose").onclick = closeModal; $("modal").onclick = e => { if (e.target.id === "modal") closeModal(); };
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
  function openProduct(code) {
    const p = byCode(code); if (!p) return; M = code;
    $("modalBody").innerHTML = `<div class="twin" style="grid-template-columns:140px 1fr">${thumb(p)}<div>
      <span class="tag pink">${p.gender === "women" ? "marketed to women" : p.gender === "men" ? "marketed to men" : "gender-neutral"}</span><span class="tag">${esc(p.cat)}</span>
      <h3 style="margin:2px 0">${esc(p.name)}</h3><div class="meta">${esc(p.brand)} ${p.qty ? "· " + esc(p.qty) : ""}</div>
      <div style="margin-top:8px">${hasPrice(p) ? `<span class="price">${priceTxt(p)}</span>${p.userPrice ? ` <small class="meta">(your price)</small>` : p.priceN ? ` <small class="meta">(Open Prices · ${p.priceN} report${p.priceN > 1 ? "s" : ""})</small>` : ""}` : `<span class="noprice">Seen it in a shop?</span> ${priceForm(p)}`}</div>
      <p class="meta" style="margin-top:8px">Barcode ${esc(p.code)} · data from Open Beauty Facts / Open Prices</p></div></div>`;
    $("modal").classList.add("open");
  }

  // ================================================================ QUESTS
  const BADGES = [
    ["♥", "First swap", () => S.swaps.length >= 1], ["♥", "5 swaps", () => S.swaps.length >= 5], ["★", "Saved some $", () => S.swaps.some(s => s.saved > 0)],
    ["✿", "Read all cases", () => EXAMPLES.every(e => S.swaps.some(s => s.id === e.id))], ["❀", "Price hero", () => S.priceAdds >= 1], ["❀", "5 prices", () => S.priceAdds >= 5],
    ["♛", "Shared a rec", () => S.posts.length >= 1], ["★", "Rated 3", () => Object.values(S.ratings).filter(r => r[me()]).length >= 3], ["♛", "Pegasus", () => levelOf(S.xp) >= 2], ["✦", "3-day streak", () => streak() >= 3]];
  let questSeed = 0;
  function renderQuest() {
    const month = today().slice(0, 7), ms = S.swaps.filter(s => s.date.startsWith(month)).length;
    $("stats").innerHTML = `<div class="stat"><b>${S.xp}</b><span>XP</span></div><div class="stat"><b>${esc(savedTotals())}</b><span>saved by swapping</span></div><div class="stat"><b>${S.swaps.length}</b><span>swaps</span></div><div class="stat"><b>${streak()}d</b><span>streak</span></div><div class="stat"><b>${S.priceAdds}</b><span>prices added</span></div>`;
    $("challBar").style.width = clamp(ms / 3, 0, 1) * 100 + "%"; $("challText").textContent = ms >= 3 ? "Challenge complete. True pony energy ♥" : `${ms} / 3 swaps this month`;
    $("badges").innerHTML = BADGES.map(([g, n, f]) => `<div class="bdg ${f() ? "got" : ""}"><b>${g}</b>${n}</div>`).join("");
    const need = pool().filter(p => !hasPrice(p) && p.img && p.q && true).sort((a, b) => (b.gender === "women") - (a.gender === "women")).slice(0, 60);
    const qs = need.length ? [...new Set(Array.from({ length: Math.min(5, need.length) }, (_, i) => need[(questSeed * 5 + i * 7) % need.length]))] : [];
    $("quests").innerHTML = qs.length ? qs.map(p => `<div class="quest">${thumb(p)}<div><b style="font-size:.85rem">${esc(p.name)}</b><div class="meta">${esc(p.brand)} ${esc(p.qty)}</div></div>${priceForm(p)}</div>`).join("") : `<div class="empty">Every product has a price. Wow ♥</div>`;
    $("swapList").innerHTML = S.swaps.length ? `<table>${S.swaps.slice().reverse().map(s => `<tr><td>${esc(s.date)}</td><td>${esc(s.from)} → <b>${esc(s.to)}</b></td><td class="save">${s.saved ? "+" + money(s.saved, s.currency) : "—"}</td></tr>`).join("")}</table>` : `<div class="empty">No swaps yet. Pick a twin in the Files ✿</div>`;
  }
  $("shuffleQ").onclick = () => { questSeed++; renderQuest(); };

  // ================================================================ CLUB
  const SEED_POSTS = [
    { id: "s1", user: "Priya", name: "Store-brand 5-blade razors (8 ct)", cat: "Razors", price: 11.99, cur: "USD", forp: "Women's pink razor refills", note: "Same blades, no pink premium. My legs can't tell.", up: 12, ts: Date.now() - 3 * 864e5, seed: true },
    { id: "s2", user: "Maya", name: "Men's 3-in-1 body wash (28 oz)", cat: "Body wash", price: 6.49, cur: "USD", forp: "", note: "Smells great, lasts forever, cheaper per ounce.", up: 8, ts: Date.now() - 2 * 864e5, seed: true },
    { id: "s3", user: "Jess", name: "Fragrance-free family lotion (32 oz)", cat: "Skin care", price: 9.97, cur: "USD", forp: "Pink 'for her' moisturizer", note: "Dermatologist-recommended and a fraction of the price.", up: 5, ts: Date.now() - 864e5, seed: true }];
  const SEED_RATINGS = { "post:s1": { Priya: 5, Maya: 4 }, "post:s2": { Maya: 5 }, "post:s3": { Jess: 4, Priya: 5, Lena: 4 } };
  function renderClub() {
    const all = S.posts.concat(SEED_POSTS).sort((a, b) => b.ts - a.ts);
    $("posts").innerHTML = all.map(p => { const r = rinfo("post:" + p.id, SEED_RATINGS["post:" + p.id]), up = p.up + (S.seedUp[p.id] || 0);
      return `<div class="card post ${p.photo ? "" : "noimg"}">${p.photo ? `<div class="thumb"><div class="blob"><img src="${esc(p.photo)}" alt=""></div></div>` : ""}<div>
        <span class="tag">${esc(p.cat)}</span><b>${esc(p.name)}</b> · ${money(+p.price, p.cur)}
        ${p.forp ? `<div class="meta">swap for: ${esc(p.forp)}</div>` : ""}<p style="margin:4px 0">${esc(p.note)}</p>
        <div>${stars("post:" + p.id, r.mine)} <small class="meta">${r.n ? r.avg.toFixed(1) + " · " + r.n + " rating" + (r.n > 1 ? "s" : "") : "rate this alternative"}</small></div>
        <div class="meta" style="margin-top:4px">${esc(p.user)} · ${new Date(p.ts).toLocaleDateString()} ${p.seed ? "· demo" : ""} <button class="btn soft sm" data-up="${p.id}" ${S.upvoted.includes(p.id) ? "disabled" : ""}>♥ ${up}</button></div></div></div>`; }).join("");
  }
  $("pCat").innerHTML = ["Razors", "Hair care", "Skin care", "Deodorant", "Body wash", "Shaving", "Fragrance"].map(c => `<option>${c}</option>`).join("");
  let photo = "";
  $("pPhoto").onchange = e => {
    const f = e.target.files[0]; if (!f) { photo = ""; return; }
    const img = new Image(); img.onload = () => { const s = 240 / Math.max(img.width, img.height, 240), c = document.createElement("canvas"); c.width = img.width * s; c.height = img.height * s; c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); photo = c.toDataURL("image/jpeg", .7); URL.revokeObjectURL(img.src); toast("Photo attached ♥"); };
    img.src = URL.createObjectURL(f);
  };
  $("postBtn").onclick = () => {
    const name = $("pName").value.trim(), price = parseFloat($("pPrice").value);
    if (!name || isNaN(price) || price < 0) return toast("Add a product name and price ♥");
    S.posts.push({ id: "u" + Date.now(), user: me(), name, cat: $("pCat").value, price, cur: $("pCur").value, forp: $("pFor").value.trim(), note: $("pNote").value.trim() || "Recommended!", up: 0, ts: Date.now(), photo });
    ["pName", "pPrice", "pNote", "pFor", "pPhoto"].forEach(i => $(i).value = ""); photo = ""; save(); addXP(15, "shared with the club"); renderClub();
  };

  // ================================================================ BOARD
  const DEMO = [["Priya", 840], ["Maya", 610], ["Jess", 470], ["Amara", 330], ["Lena", 180]];
  function renderBoard() {
    const rows = DEMO.map(([n, xp]) => ({ n, xp })).concat([{ n: me(), xp: S.xp, me: true }]).sort((a, b) => b.xp - a.xp);
    $("boardTable").innerHTML = `<tr><th>#</th><th>Pony</th><th>Level</th><th>XP</th></tr>` + rows.map((r, i) => `<tr class="${r.me ? "me" : ""}"><td>${i < 3 ? ["♛", "★", "✦"][i] : i + 1}</td><td>${esc(r.n)}${r.me ? " (you)" : ""}</td><td>${LEVELS[levelOf(r.xp)].n}</td><td>${r.xp}</td></tr>`).join("");
  }

  // ================================================================ events
  document.addEventListener("click", e => {
    const t = e.target;
    const open = t.closest("[data-open]"); if (open) return openProduct(open.dataset.open);
    const mk = t.closest("[data-market]"); if (mk) { S.market = mk.dataset.market; save(); H.shown = 24; H.cat = "All"; pills(); return renderShelf(); }
    const cat = t.closest("[data-cat]"); if (cat) { H.cat = cat.dataset.cat; H.shown = 24; pills(); return renderShelf(); }
    const mode = t.closest("[data-mode]"); if (mode) { H.mode = mode.dataset.mode; H.shown = 24; pills(); return renderShelf(); }
    const st = t.closest("[data-rate] [data-v]");
    if (st) { const key = st.parentElement.dataset.rate, first = !(S.ratings[key] || {})[me()]; (S.ratings[key] = S.ratings[key] || {})[me()] = +st.dataset.v; save(); if (first) addXP(3, "thanks for rating ♥"); else toast("Rating updated ♥"); renderFiles(); renderClub(); return; }
    const up = t.closest("[data-up]"); if (up) { const id = up.dataset.up; if (S.upvoted.includes(id)) return; S.upvoted.push(id); const sp = S.posts.find(x => x.id === id); if (sp) sp.up++; else S.seedUp[id] = (S.seedUp[id] || 0) + 1; save(); return renderClub(); }
    const ex = t.closest("[data-exswap]");
    if (ex && !ex.disabled) { const e2 = EXAMPLES.find(x => x.id === ex.dataset.exswap);
      S.swaps.push({ id: e2.id, from: e2.pink.name.slice(0, 40), to: e2.twin.name.slice(0, 40), saved: e2.saving || 0, currency: "USD", date: today() }); save(); burst(140);
      addXP(50, e2.saving ? `you'd save about ${money(e2.saving)}!` : "smart swap!"); return renderFiles(); }
    const ap = t.closest("[data-addprice]");
    if (ap) { const code = ap.dataset.addprice, box = ap.parentElement, v = parseFloat(box.querySelector("input").value);
      if (isNaN(v) || v <= 0) return toast("Enter a price first ♥");
      S.prices[code] = { price: v, currency: box.querySelector("select").value }; S.priceAdds++; applyPrices(); save(); addXP(10, "price added, thank you!");
      renderShelf(); if (M) openProduct(M); if ($("v-quest").classList.contains("active")) renderQuest(); return; }
    const go = t.closest("[data-go]"); if (go) document.querySelector(`#nav button[data-view="${go.dataset.go}"]`).click();
  });
  const RENDER = { files: renderFiles, shelf: () => { pills(); renderShelf(); }, quest: renderQuest, club: renderClub, board: renderBoard };
  $("nav").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    document.querySelectorAll("#nav button,.view").forEach(el => el.classList.remove("active"));
    b.classList.add("active"); $("v-" + b.dataset.view).classList.add("active"); scrollTo({ top: 0 }); RENDER[b.dataset.view]();
  };
  $("nameInput").value = S.name; $("nameInput").oninput = e => { S.name = e.target.value; save(); };

  // ================================================================ boot
  const MQ = "Spot the pink tax ✦ Know your US shelf ✦ Swap smart ✦ Share what works ✦ Prices in USD ✦ ";
  $("mtrack").innerHTML = Array.from({ length: 10 }, () => `<span>${MQ}</span>`).join("");
  $("dataStamp").textContent = DATA ? `shelf data pulled ${new Date(DATA.meta.fetchedAt).toLocaleDateString()} · ${P.length} products (${P.filter(isUS).length} US)` : "no shelf data file yet";
  pills(); hud(); renderFiles(); renderBoard();
  { const v = location.hash.slice(1); if (RENDER[v] && v !== "files") document.querySelector(`#nav button[data-view="${v}"]`).click(); } // deep link, e.g. index.html#shelf
})();
