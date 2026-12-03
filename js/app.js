// Pink Pony Club — UI + game logic. Palette rule: pink + lilac only (glyphs, not colour emoji).
(() => {
  const ML = window.PPC_ML;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const today = () => new Date().toISOString().slice(0, 10);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const pick = a => a[(Math.random() * a.length) | 0];

  // ---------------------------------------------------------------- state
  const KEY = "ppc.v2";
  const S = Object.assign({ name: "", xp: 0, days: [], swaps: [], ratings: {}, posts: [], upvoted: [], seedUp: {}, prices: {}, matcher: null,
    swipes: 0, trainedLab: false, priceAdds: 0 }, JSON.parse(localStorage.getItem(KEY) || "{}"));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast("Storage is full ♥ (try smaller photos)"); } };
  const me = () => S.name.trim() || "You";

  const DATA = window.PPC_DATA;
  const P = DATA ? DATA.products : [];
  let EXTRA = []; // live-search results this session
  const pool = () => P.concat(EXTRA);
  const byCode = c => pool().find(p => p.code === c);
  function applyPrices() { for (const [c, v] of Object.entries(S.prices)) { const p = byCode(c); if (p) { p.price = v.price; p.currency = v.currency; p.userPrice = true; } } }
  applyPrices();

  const matcher = new ML.TwinMatcher(S.matcher); matcher.fit(P);
  const det = new ML.PinkDetector();
  const LAB = { hist: [], info: null, timer: null };
  const pinkCache = new Map();
  const pinkScore = p => p.gender === "women" ? 1 : (pinkCache.has(p.code) ? pinkCache.get(p.code) : (pinkCache.set(p.code, det.predict(p)), pinkCache.get(p.code)));
  const SNEAKY = 0.55;

  // ---------------------------------------------------------------- fx
  function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2400); }
  const cv = $("confetti"), cx = cv.getContext("2d"); let parts = [];
  function burst(n = 110) {
    cv.width = innerWidth; cv.height = innerHeight;
    const cols = ["#ff7eb8", "#ffa8cf", "#ec4f9e", "#c4a6ff", "#a97df0", "#dcc9ff", "#ffcce3"];
    for (let i = 0; i < n; i++) parts.push({ x: innerWidth / 2, y: innerHeight / 3, vx: (Math.random() - .5) * 14, vy: -Math.random() * 13 - 3, r: 4 + Math.random() * 6, c: pick(cols), rot: Math.random() * 6, vr: (Math.random() - .5) * .4, heart: Math.random() < .35 });
    if (parts.length === n) requestAnimationFrame(tick);
  }
  function tick() {
    cx.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter(p => p.y < cv.height + 20);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += .35; p.vx *= .99; p.rot += p.vr;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c;
      if (p.heart) { cx.font = p.r * 3 + "px sans-serif"; cx.fillText("♥", -p.r, p.r); } else cx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.4);
      cx.restore();
    }
    if (parts.length) requestAnimationFrame(tick); else cx.clearRect(0, 0, cv.width, cv.height);
  }
  (() => { const g = ["✦", "✧", "♥", "❀", "✿"]; $("sparkles").innerHTML = Array.from({ length: 26 }, () =>
    `<i style="left:${Math.random() * 100}%;font-size:${10 + Math.random() * 22}px;animation-duration:${14 + Math.random() * 22}s;animation-delay:-${Math.random() * 30}s">${pick(g)}</i>`).join(""); })();

  // ---------------------------------------------------------------- mascot & levels
  const LEVELS = [{ n: "Foal", xp: 0 }, { n: "Pony", xp: 100 }, { n: "Pegasus", xp: 300 }, { n: "Unicorn", xp: 600 }, { n: "Alicorn Queen", xp: 1000 }];
  const levelOf = xp => { let i = 0; LEVELS.forEach((l, k) => { if (xp >= l.xp) i = k; }); return i; };
  function mascotSVG(lv) {
    const wing = `<path d="M17 52 C-2 44 -4 26 6 14 C8 28 16 32 24 36Z" fill="#efe5ff" stroke="#c4a6ff" stroke-width="1.5"/><path d="M83 52 C102 44 104 26 94 14 C92 28 84 32 76 36Z" fill="#efe5ff" stroke="#c4a6ff" stroke-width="1.5"/>`;
    return `<svg viewBox="-6 -10 112 112" width="100%" height="100%"><defs><linearGradient id="hg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ec4f9e"/><stop offset="1" stop-color="#dcc9ff"/></linearGradient></defs>
      ${lv >= 2 ? wing : ""}
      <path d="M18 50 C8 30 25 8 50 10 C75 8 92 30 82 50 C92 72 80 92 60 90 L40 90 C20 92 8 72 18 50Z" fill="#c4a6ff"/>
      <path d="M28 32 L22 8 L44 24Z" fill="#ffa8cf"/><path d="M72 32 L78 8 L56 24Z" fill="#ffa8cf"/>
      <path d="M28 28 L26 14 L38 24Z" fill="#ffe6f1"/><path d="M72 28 L74 14 L62 24Z" fill="#ffe6f1"/>
      ${lv >= 4 ? `<path d="M50 -9 L43 26 L57 26Z" fill="url(#hg)" stroke="#fff" stroke-width="1"/><path d="M47 6 L53 8 M46 14 L54 16 M45 21 L55 23" stroke="#fff" stroke-width="1.2" opacity=".8"/>` : ""}
      <ellipse cx="50" cy="57" rx="29" ry="27" fill="#ffcce3"/>
      <ellipse cx="50" cy="73" rx="16" ry="11" fill="#ffe6f1"/>
      <ellipse cx="44" cy="72" rx="2" ry="2.8" fill="#ec4f9e" opacity=".55"/><ellipse cx="56" cy="72" rx="2" ry="2.8" fill="#ec4f9e" opacity=".55"/>
      <path d="M43 79 Q50 85 57 79" stroke="#c93a85" stroke-width="2" fill="none" stroke-linecap="round"/>
      <circle cx="30" cy="67" r="5.5" fill="#ff7eb8" opacity=".45"/><circle cx="70" cy="67" r="5.5" fill="#ff7eb8" opacity=".45"/>
      <ellipse class="blink" cx="37" cy="55" rx="5.8" ry="7.5" fill="#5d3a99"/><ellipse class="blink" cx="63" cy="55" rx="5.8" ry="7.5" fill="#5d3a99"/>
      <circle cx="35.2" cy="52" r="2.3" fill="#fff"/><circle cx="61.2" cy="52" r="2.3" fill="#fff"/><circle cx="39" cy="58" r="1.1" fill="#fff"/><circle cx="65" cy="58" r="1.1" fill="#fff"/>
      <path d="M26 32 C36 14 64 14 74 32 C64 28 57 36 50 42 C45 35 36 28 26 32Z" fill="#a97df0"/>
      <path d="M50 42 C55 34 64 28 74 32 C70 38 60 42 50 42Z" fill="#ff7eb8"/>
      ${lv >= 2 ? `<g transform="translate(70 24)"><path d="M0 0 L-13 -8 L-13 8Z" fill="#ec4f9e"/><path d="M0 0 L13 -8 L13 8Z" fill="#ec4f9e"/><circle r="4" fill="#ffa8cf"/></g>` : ""}
      ${lv >= 5 ? `<path d="M30 14 L34 4 L40 11 L46 2 L50 11 L54 2 L60 11 L66 4 L70 14Z" fill="#ff7eb8" stroke="#fff" stroke-width="1.5" transform="translate(0 -2)"/>` : ""}
    </svg>`;
  }
  let shownLevel = -1;
  function savedTotals() {
    const t = {}; for (const s of S.swaps) t[s.currency] = (t[s.currency] || 0) + s.saved;
    return Object.entries(t).map(([c, v]) => ML.money(v, c)).join(" + ") || "0";
  }
  function streak() {
    const d = new Set(S.days); let n = 0; const x = new Date();
    if (!d.has(x.toISOString().slice(0, 10))) x.setDate(x.getDate() - 1);
    while (d.has(x.toISOString().slice(0, 10))) { n++; x.setDate(x.getDate() - 1); }
    return n;
  }
  function hud() {
    const lv = levelOf(S.xp), cur = LEVELS[lv], nxt = LEVELS[lv + 1];
    if (lv !== shownLevel) { $("mascot").innerHTML = mascotSVG(lv + 1); shownLevel = lv; }
    $("levelName").textContent = `Lv ${lv + 1} · ${cur.n}`;
    $("xpFill").style.width = (nxt ? clamp((S.xp - cur.xp) / (nxt.xp - cur.xp), 0, 1) * 100 : 100) + "%";
    $("chips").innerHTML = `<span class="chip">✦ ${S.xp} XP${nxt ? ` · ${nxt.xp - S.xp} to ${nxt.n}` : " · max"}</span><span class="chip">♥ saved ${esc(savedTotals())}</span><span class="chip">❀ streak ${streak()}d</span>`;
  }
  function addXP(n, why) {
    const before = levelOf(S.xp); S.xp += n;
    if (!S.days.includes(today())) S.days.push(today());
    save(); hud();
    if (levelOf(S.xp) > before) { burst(220); toast(`Level up! You're a ${LEVELS[levelOf(S.xp)].n} ♥`); }
    else if (why) toast(`+${n} XP · ${why}`);
  }
  $("mascot").onclick = () => { burst(40); toast(pick(["Neigh! ♥", "Pink tax? Not on our watch.", "Swap smart, sparkle harder ✦", "Hay, you're doing great ❀"])); };

  // ---------------------------------------------------------------- helpers
  const stars = (key, mine) => `<span class="stars" data-rate="${esc(key)}">${[1, 2, 3, 4, 5].map(i => `<span data-v="${i}" class="${i <= mine ? "on" : ""}">★</span>`).join("")}</span>`;
  function ratingInfo(key) {
    const r = S.ratings[key] || {}, v = Object.values(r);
    return { avg: v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0, n: v.length, mine: r[me()] || 0 };
  }
  const thumb = (p, badge = "") => `<div class="thumb ${p.img ? "" : "ph"}">${p.img ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(p.img)}" alt="" onerror="this.parentNode.classList.add('ph');this.remove()">` : ""}${badge}</div>`;
  const priceTxt = p => p.price ? `${ML.money(p.price, p.currency)}${ML.unitPrice(p) ? ` <small>· ${ML.money(ML.unitPrice(p), p.currency)} ${ML.unitLabel(p)}</small>` : ""}` : "";
  const savingFor = (p, c) => { if (!ML.comparable(p, c)) return 0; return p.price - ML.unitPrice(c) * (p.q.base / (p.q.type === "count" ? 1 : 100)); };
  const priceForm = p => `<span class="q-in"><input type="number" min="0" step="0.01" placeholder="price" data-pin="${esc(p.code)}"><select data-pcur="${esc(p.code)}">${["EUR", "GBP", "USD"].map(c => `<option ${c === (p.currency || "EUR") ? "selected" : ""}>${c}</option>`).join("")}</select><button class="btn sm" data-addprice="${esc(p.code)}">Add</button></span>`;

  // ---------------------------------------------------------------- HUNT
  const H = { q: "", cat: "All", mode: "all", shown: 24 };
  const CATS = ["All", ...new Set(P.map(p => p.cat).filter(c => c !== "Other"))];
  function renderHero() {
    if (!P.length) { $("heroText").innerHTML = "No data file yet. Run <b>node scripts/fetch-data.mjs</b> to pull real products."; return; }
    const women = P.filter(p => p.gender === "women").length, priced = P.filter(p => p.price).length;
    const g = ML.gapStats(matcher, pool()); renderHero.g = g;
    $("heroText").innerHTML = `Scanned <b>${P.length.toLocaleString()}</b> real products · <b>${women}</b> marketed to women · <b>${priced}</b> with real prices.` +
      (g.pairs.length ? ` Matched <b>${g.pairs.length}</b> pink product${g.pairs.length > 1 ? "s" : ""} to a priced twin. The average unit-price gap is <b>${g.overall >= 0 ? "+" : ""}${(g.overall * 100).toFixed(0)}%</b>.`
        : ` Not enough overlapping prices yet to measure the gap. Complete <b>Price Quests</b> to unlock it.`);
    const max = Math.max(0.2, ...g.byCat.map(c => Math.abs(c.mean)));
    $("gapbars").innerHTML = g.byCat.map(c => `<div class="gap"><span>${esc(c.cat)}</span><div class="track"><div class="fill" style="width:${clamp(Math.abs(c.mean) / max, .04, 1) * 100}%;${c.mean < 0 ? "background:linear-gradient(90deg,var(--l300),var(--l500))" : ""}"></div></div><span>${c.mean >= 0 ? "+" : ""}${(c.mean * 100).toFixed(0)}% <small>n=${c.n}</small></span></div>`).join("");
  }
  function filtered() {
    const toks = ML.tokens(H.q, false);
    let L = pool().filter(p => (H.cat === "All" || p.cat === H.cat) && (!toks.length || toks.every(t => ML.norm(p.name + " " + p.brand + " " + p.cat + " " + p.tags.join(" ")).includes(t))));
    if (H.mode === "pink") L = L.filter(p => p.gender === "women");
    if (H.mode === "sneaky") L = L.filter(p => p.gender === "neutral" && pinkScore(p) > SNEAKY);
    if (H.mode === "priced") L = L.filter(p => p.price);
    const rank = p => (p.price ? 2 : 0) + (p.img ? 1 : 0) + (H.mode === "sneaky" ? pinkScore(p) : 0);
    return L.sort((a, b) => rank(b) - rank(a));
  }
  function renderGrid() {
    if (!P.length) { $("grid").innerHTML = `<div class="card empty" style="grid-column:1/-1">No product data found. Run <code>node scripts/fetch-data.mjs</code> first.</div>`; $("more").style.display = "none"; return; }
    const L = filtered();
    $("grid").innerHTML = L.slice(0, H.shown).map(p => {
      const s = pinkScore(p);
      const badge = p.gender === "women" ? `<span class="badge">PINK-MARKETED</span>` : p.gender === "neutral" && s > SNEAKY ? `<span class="badge sneaky">SNEAKY PINK?</span>` : "";
      return `<div class="pcard" data-open="${esc(p.code)}">${thumb(p, badge)}<div class="br">${esc(p.brand || p.cat)}</div><div class="nm">${esc(p.name)}</div>
        <div class="meter" title="pink-coded score"><div style="width:${Math.round(s * 100)}%"></div></div>
        <div>${p.price ? `<span class="price">${priceTxt(p)}</span>` : `<span class="noprice">no price yet · add one ♥</span>`}${p.qty ? ` <span class="noprice">${esc(p.qty)}</span>` : ""}</div></div>`;
    }).join("") || `<div class="card empty" style="grid-column:1/-1">Nothing matches. Try <b>Search live</b> to ask Open Beauty Facts ✦</div>`;
    $("more").style.display = L.length > H.shown ? "" : "none";
  }
  function pills() {
    $("catPills").innerHTML = CATS.map(c => `<button class="pill ${c === H.cat ? "on" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("");
    $("modePills").innerHTML = [["all", "Everything"], ["pink", "Pink-marketed"], ["sneaky", "Sneaky pink?"], ["priced", "Has real price"]].map(([k, l]) => `<button class="pill ${k === H.mode ? "on" : ""}" data-mode="${k}">${l}</button>`).join("");
  }
  $("q").oninput = e => { H.q = e.target.value; H.shown = 24; renderGrid(); };
  $("more").onclick = () => { H.shown += 24; renderGrid(); };

  // live search against the real Open Beauty Facts API (CORS-enabled)
  const WOMEN_W = /\b(women|woman|femme|femmes|pour elle|for her|lady|ladies|girl|feminine|kadin|damen|donna|mujer|venus)\b/i, MEN_W = /\b(men|man|homme|hommes|pour lui|for him|male|boy|masculine|erkek|herren|uomo|hombre)\b/i;
  const guessCat = t => /razor|blade|shav/i.test(t) ? "Razors" : /deodor|antiperspir/i.test(t) ? "Deodorant" : /shampoo|condition|hair/i.test(t) ? "Hair care" : /shower|body wash|gel douche/i.test(t) ? "Body wash" : /cream|lotion|sun|moistur|serum/i.test(t) ? "Skin care" : /parfum|perfume|eau de/i.test(t) ? "Fragrance" : "Other";
  function parseQty(q) {
    const s = (q || "").toLowerCase().replace(",", "."); const m = s.match(/(\d+(?:\.\d+)?)\s*(ml|cl|l|kg|g|oz)\b/); if (!m) return null;
    const f = { ml: [1, "vol"], cl: [10, "vol"], l: [1000, "vol"], g: [1, "mass"], kg: [1000, "mass"], oz: [28.35, "mass"] }[m[2]]; return { base: +m[1] * f[0], type: f[1] };
  }
  $("live").onclick = async () => {
    const term = $("q").value.trim(); if (!term) return toast("Type something to search first ✦");
    $("live").disabled = true; $("liveNote").textContent = "Asking Open Beauty Facts…";
    try {
      const r = await fetch(`https://world.openbeautyfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(term)}&search_simple=1&action=process&json=1&page_size=40&fields=code,product_name,brands,quantity,categories_tags,labels_tags,image_front_small_url`);
      const d = await r.json(); let added = 0;
      for (const x of d.products || []) {
        const name = (x.product_name || "").trim(); if (!name || pool().some(p => p.code === x.code)) continue;
        const text = [name, x.brands, (x.categories_tags || []).join(" ")].join(" ");
        const g = WOMEN_W.test(text) && !MEN_W.test(text) ? "women" : MEN_W.test(text) && !WOMEN_W.test(text) ? "men" : "neutral";
        EXTRA.push({ code: x.code, name, brand: (x.brands || "").split(",")[0], qty: x.quantity || "", q: parseQty(x.quantity), cat: guessCat(text), tags: (x.categories_tags || []).map(t => t.replace(/^\w\w:/, "")).slice(0, 8), img: x.image_front_small_url || "", gender: g });
        added++;
      }
      applyPrices(); $("liveNote").textContent = `Live: found ${d.count ?? 0} on Open Beauty Facts, added ${added} new to your session.`;
      if (added) addXP(5, `discovered ${added} products`); H.shown = 24; renderGrid();
    } catch { $("liveNote").textContent = "Couldn't reach Open Beauty Facts right now. Try again in a minute."; }
    $("live").disabled = false;
  };

  // twin finder modal
  let M = null;
  function openModal(html) { $("modalBody").innerHTML = html; $("modal").classList.add("open"); }
  function closeModal() { $("modal").classList.remove("open"); M = null; }
  $("modalClose").onclick = closeModal; $("modal").onclick = e => { if (e.target.id === "modal") closeModal(); };
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
  function openTwin(code) {
    const p = byCode(code); if (!p) return; M = code;
    const twins = matcher.twins(p, pool(), 3), s = pinkScore(p);
    openModal(`
      <div class="twin" style="grid-template-columns:130px 1fr;background:var(--p50)">${thumb(p)}<div>
        <span class="tag pink">${p.gender === "women" ? "pink-marketed" : p.gender === "men" ? "men-marketed" : "gender-neutral"}</span><span class="tag">${esc(p.cat)}</span>
        <h3 style="margin:2px 0">${esc(p.name)}</h3><div class="meta">${esc(p.brand)} ${p.qty ? "· " + esc(p.qty) : ""}</div>
        <div class="meter" style="margin:6px 0"><div style="width:${Math.round(s * 100)}%"></div></div><div class="meta">pink-coded score ${Math.round(s * 100)}%</div>
        <div style="margin-top:6px">${p.price ? `<span class="price">${priceTxt(p)}</span>${p.userPrice ? ` <small class="meta">(your price)</small>` : p.priceN ? ` <small class="meta">(Open Prices · ${p.priceN} report${p.priceN > 1 ? "s" : ""})</small>` : ""}` : `<span class="noprice">Seen it in a shop?</span> ${priceForm(p)}`}</div></div></div>
      <h3 style="margin:14px 0 0">Best twins <small class="meta">· ranked by your Twin Matcher</small></h3>
      ${twins.length ? twins.map(({ c, s }) => {
        const sv = savingFor(p, c), r = ratingInfo("t:" + c.code);
        return `<div class="twin">${thumb(c)}<div>
          <div class="meta">${esc(c.brand)} ${c.qty ? "· " + esc(c.qty) : ""} · <b>${Math.round(s * 100)}% match</b></div><b>${esc(c.name)}</b>
          <div style="margin:4px 0">${c.price ? `<span class="price">${priceTxt(c)}</span>` : `<span class="noprice">no price yet</span> ${priceForm(c)}`}</div>
          ${sv > 0 ? `<div class="save">Save ${ML.money(sv, p.currency)} for the same amount (${Math.round(sv / p.price * 100)}%)</div>` : ML.comparable(p, c) ? `<div class="meta">No saving vs this one.</div>` : `<div class="meta">Add prices on both to see the saving.</div>`}
          <div style="margin:6px 0">${stars("t:" + c.code, r.mine)} <small class="meta">${r.n ? r.avg.toFixed(1) + " avg · " + r.n : "rate this swap"}</small></div>
          <button class="btn sm" data-twin="1" data-a="${esc(p.code)}" data-b="${esc(c.code)}">♥ good twin</button>
          <button class="btn soft sm" data-twin="0" data-a="${esc(p.code)}" data-b="${esc(c.code)}">✖ not a twin</button>
          <button class="btn sm" data-swap data-a="${esc(p.code)}" data-b="${esc(c.code)}" ${sv > 0 ? "" : "disabled"}>I swapped!</button></div></div>`;
      }).join("") : `<div class="empty">No twins found in this category yet. Try <b>Search live</b> ✦</div>`}`);
  }

  // ---------------------------------------------------------------- SWIPE GAME
  let cur = null;
  function nextPair() {
    const W = pool().filter(p => p.gender === "women" && p.img);
    if (!W.length) return null;
    for (let tries = 0; tries < 25; tries++) {
      const p = pick(W);
      const cands = pool().filter(c => c.gender !== "women" && c.cat === p.cat && c.img && c.code !== p.code).map(c => { const f = matcher.features(p, c); return { c, f, s: matcher.prob(f) }; });
      if (cands.length < 3) continue;
      const top = cands.sort((a, b) => b.s - a.s).slice(0, 14).sort((a, b) => Math.abs(a.s - .5) - Math.abs(b.s - .5)); // uncertainty sampling
      const t = pick(top.slice(0, 3)); return { p, c: t.c, f: t.f, s: t.s };
    }
    return null;
  }
  function renderBars(el) {
    const w = matcher.w, mx = Math.max(1, ...w.map(Math.abs));
    $(el).innerHTML = ML.FEATURE_NAMES.map((n, i) => `<div class="wbar"><span>${n}</span><div class="t"><div class="f" style="width:${clamp(Math.abs(w[i]) / mx, .03, 1) * 100}%"></div></div><span>${w[i].toFixed(2)}</span></div>`).join("");
  }
  function swipeStats() {
    const a = matcher.recentAcc;
    $("swStats").textContent = `${matcher.n} swipes taught so far` + (a === null ? "." : ` · the model agreed with you on ${Math.round(a * 100)}% of your last ${matcher.recent.length}.`) + " Bigger bar = it trusts that clue more.";
    renderBars("swBars");
  }
  function showCard() {
    cur = nextPair();
    if (!cur) { $("deck").innerHTML = `<div class="card empty">Need pink-marketed products with photos to play. Run the data pipeline first ♥</div>`; return; }
    const { p, c, s } = cur;
    $("deck").innerHTML = `<div class="scard" id="scard"><span class="stamp yes">TWIN ♥</span><span class="stamp no">NOPE ✖</span>
      <div class="pair"><div class="side">${thumb(p)}<div class="cap">${esc(p.name)}<div class="meta">${esc(p.brand)} ${esc(p.qty)}</div></div></div>
      <div class="side">${thumb(c)}<div class="cap">${esc(c.name)}<div class="meta">${esc(c.brand)} ${esc(c.qty)}</div></div></div></div>
      <div class="meta" style="text-align:center">Model guess: ${Math.round(s * 100)}% twin · swipe to teach it</div></div>`;
    bindDrag($("scard"));
  }
  function bindDrag(el) {
    let x0 = null, dx = 0;
    const yes = el.querySelector(".yes"), no = el.querySelector(".no");
    el.onpointerdown = e => { x0 = e.clientX; el.classList.add("dragging"); el.setPointerCapture(e.pointerId); };
    el.onpointermove = e => { if (x0 === null) return; dx = e.clientX - x0; el.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`; yes.style.opacity = clamp(dx / 100, 0, 1); no.style.opacity = clamp(-dx / 100, 0, 1); };
    el.onpointerup = () => { if (x0 === null) return; el.classList.remove("dragging"); x0 = null; if (Math.abs(dx) > 100) decide(dx > 0 ? 1 : 0); else { el.style.transform = ""; yes.style.opacity = no.style.opacity = 0; } dx = 0; };
  }
  function decide(y) {
    if (!cur) return; const el = $("scard");
    matcher.update(cur.f, y); S.matcher = matcher.dump(); S.swipes++; save();
    if (el) { el.style.transform = `translateX(${y ? 600 : -600}px) rotate(${y ? 25 : -25}deg)`; el.style.opacity = 0; }
    if (S.swipes % 10 === 0) { burst(60); addXP(25, "10-swipe streak bonus"); } else addXP(5);
    swipeStats(); setTimeout(showCard, 300);
  }
  $("swYes").onclick = () => decide(1); $("swNo").onclick = () => decide(0);
  document.addEventListener("keydown", e => { if ($("v-swipe").classList.contains("active") && !e.target.matches("input,textarea")) { if (e.key === "ArrowRight") decide(1); if (e.key === "ArrowLeft") decide(0); } });

  // ---------------------------------------------------------------- LAB
  function trainDetector(opts, animate) {
    if (LAB.timer) clearInterval(LAB.timer);
    const tr = det.trainer(P, opts); LAB.hist = []; LAB.info = { nTrain: tr.nTrain, nTest: tr.nTest, nPos: tr.nPos, vocab: tr.vocab, baseline: tr.baseline };
    const step = () => { const r = tr.epoch(); LAB.hist.push(r); if (animate) { drawChart(); metrics(); } return tr.done; };
    pinkCache.clear();
    if (!animate) { while (!step()); return; }
    $("train").disabled = true;
    LAB.timer = setInterval(() => { if (step()) { clearInterval(LAB.timer); $("train").disabled = false; words(); tryIt(); sneaky(); pinkCache.clear();
      if (!S.trainedLab) { S.trainedLab = true; burst(120); addXP(30, "first model trained!"); } else toast("Trained ✦"); } }, 140);
  }
  function drawChart() {
    const c = $("chart"), dpr = devicePixelRatio || 1, W = c.clientWidth, Hh = c.clientHeight; if (!W) return;
    c.width = W * dpr; c.height = Hh * dpr; const g = c.getContext("2d"); g.scale(dpr, dpr);
    const h = LAB.hist, pad = 34, mx = Math.max(0.1, ...h.map(r => Math.max(r.train.loss, r.test.loss))) * 1.1, n = Math.max(h.length, 2);
    g.strokeStyle = "#efe5ff"; g.fillStyle = "#8b6fb5"; g.font = "11px sans-serif"; g.lineWidth = 1;
    for (let i = 0; i <= 4; i++) { const y = pad / 2 + (Hh - pad * 1.4) * i / 4; g.beginPath(); g.moveTo(pad, y); g.lineTo(W - 10, y); g.stroke(); g.fillText((mx * (1 - i / 4)).toFixed(2), 4, y + 4); }
    g.fillText("epoch →", W - 56, Hh - 6);
    const line = (key, col) => { g.strokeStyle = col; g.lineWidth = 3; g.lineJoin = "round"; g.beginPath();
      h.forEach((r, i) => { const x = pad + (W - pad - 14) * (i / (n - 1)), y = pad / 2 + (Hh - pad * 1.4) * (1 - r[key].loss / mx); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); };
    line("train", "#ec4f9e"); line("test", "#8a5ad6");
  }
  function metrics() {
    const last = LAB.hist[LAB.hist.length - 1], I = LAB.info; if (!last) return;
    const m = (v, l) => `<div class="metric"><b>${v}</b><span>${l}</span></div>`, t = last.test;
    $("metrics").innerHTML = m(`${(t.f1 * 100).toFixed(0)}%`, "test F1 (the honest score)") + m(`${(t.acc * 100).toFixed(0)}%`, `accuracy (guess-all-no = ${(I.baseline * 100).toFixed(0)}%)`) +
      m(`${(t.prec * 100).toFixed(0)}%`, "precision") + m(`${(t.rec * 100).toFixed(0)}%`, "recall") + m(I.vocab, "words learned") + m(`${I.nTrain}/${I.nTest}`, "train / test products");
  }
  function words() {
    const t = det.topWords(14);
    $("wPink").innerHTML = t.pink.map(x => `<span class="word">${esc(x.word)}</span>`).join("");
    $("wOther").innerHTML = t.other.map(x => `<span class="word o">${esc(x.word)}</span>`).join("");
  }
  function tryIt() {
    const txt = $("try").value, s = det.predictText(txt);
    $("tryBar").style.width = Math.max(s * 100, 6) + "%"; $("tryBar").textContent = Math.round(s * 100) + "% pink-coded";
    $("tryWhy").innerHTML = det.explain(txt).map(x => `<span class="word ${x.push < 0 ? "o" : ""}">${esc(x.word)} ${x.push >= 0 ? "▲" : "▼"}</span>`).join("") || `<span class="sub">Type some product words…</span>`;
  }
  function sneaky() {
    const L = P.filter(p => p.gender === "neutral" && p.img).map(p => ({ p, s: det.predict(p) })).sort((a, b) => b.s - a.s).slice(0, 6);
    $("sneaky").innerHTML = L.map(({ p, s }) => `<div class="pcard" data-open="${esc(p.code)}">${thumb(p, `<span class="badge sneaky">${Math.round(s * 100)}% PINK-CODED</span>`)}<div class="br">${esc(p.brand)}</div><div class="nm">${esc(p.name)}</div></div>`).join("") || `<div class="empty">Train the model first ✦</div>`;
  }
  function renderLab() {
    if (!P.length) return;
    drawChart(); metrics(); words(); tryIt(); sneaky(); renderBars("labBars");
  }
  $("ep").oninput = e => $("epV").textContent = e.target.value; $("lr").oninput = e => $("lrV").textContent = e.target.value;
  $("train").onclick = () => trainDetector({ epochs: +$("ep").value, lr: +$("lr").value }, true);
  $("try").oninput = tryIt;
  $("resetMatcher").onclick = () => { matcher.reset(); matcher.fit(P); S.matcher = null; save(); renderBars("labBars"); toast("The matcher forgot everything ♥"); };

  // ---------------------------------------------------------------- QUESTS
  const BADGES = [
    ["♥", "First swap", () => S.swaps.length >= 1], ["♥", "3 swaps", () => S.swaps.length >= 3], ["★", "Saved something", () => S.swaps.some(s => s.saved > 0)],
    ["✦", "Trained a model", () => S.trainedLab], ["✿", "10 swipes", () => S.swipes >= 10], ["✿", "50 swipes", () => S.swipes >= 50],
    ["❀", "Price hero", () => S.priceAdds >= 1], ["❀", "5 prices", () => S.priceAdds >= 5], ["♛", "Shared a rec", () => S.posts.length >= 1],
    ["★", "Rated 3 swaps", () => Object.values(S.ratings).filter(r => r[me()]).length >= 3], ["♛", "Pegasus", () => levelOf(S.xp) >= 2], ["✦", "3-day streak", () => streak() >= 3]];
  let questSeed = 0;
  function renderQuest() {
    const month = today().slice(0, 7), ms = S.swaps.filter(s => s.date.startsWith(month)).length;
    $("stats").innerHTML = `<div class="stat"><b>${S.xp}</b><span>XP</span></div><div class="stat"><b>${esc(savedTotals())}</b><span>saved by swapping</span></div><div class="stat"><b>${S.swaps.length}</b><span>swaps</span></div><div class="stat"><b>${streak()}d</b><span>streak</span></div><div class="stat"><b>${S.swipes}</b><span>swipes taught</span></div><div class="stat"><b>${S.priceAdds}</b><span>prices added</span></div>`;
    $("challBar").style.width = clamp(ms / 3, 0, 1) * 100 + "%"; $("challText").textContent = ms >= 3 ? "Challenge complete. True pony energy ♥" : `${ms} / 3 swaps this month`;
    $("badges").innerHTML = BADGES.map(([g, n, f]) => `<div class="bdg ${f() ? "got" : ""}"><b>${g}</b>${n}</div>`).join("");
    const need = P.filter(p => !p.price && p.img && p.q && (p.gender === "women" || p.cat !== "Other"));
    const order = need.sort((a, b) => (b.gender === "women") - (a.gender === "women")).slice(0, 60);
    const qs = order.length ? Array.from({ length: Math.min(5, order.length) }, (_, i) => order[(questSeed * 5 + i * 7) % order.length]) : [];
    $("quests").innerHTML = qs.length ? [...new Set(qs)].map(p => `<div class="quest">${thumb(p)}<div><b style="font-size:.85rem">${esc(p.name)}</b><div class="meta">${esc(p.brand)} ${esc(p.qty)}</div></div>${priceForm(p)}</div>`).join("") : `<div class="empty">Every product has a price. Wow ♥</div>`;
    $("swapList").innerHTML = S.swaps.length ? `<table>${S.swaps.slice().reverse().map(s => `<tr><td>${esc(s.date)}</td><td>${esc(s.from)} → <b>${esc(s.to)}</b></td><td class="save">+${ML.money(s.saved, s.currency)}</td></tr>`).join("")}</table>` : `<div class="empty">No swaps yet. Find one in Hunt ✿</div>`;
  }
  $("shuffleQ").onclick = () => { questSeed++; renderQuest(); };

  // ---------------------------------------------------------------- CLUB
  const SEED_POSTS = [
    { id: "s1", user: "Priya", name: "Plain 5-blade razors (unisex pack)", cat: "Razors", price: 9.99, cur: "EUR", forp: "Women's pink razor refills", note: "Same blades, no pink premium. My legs can't tell.", up: 12, ts: Date.now() - 3 * 864e5, seed: true },
    { id: "s2", user: "Maya", name: "Men's 3-in-1 body wash", cat: "Body wash", price: 5.49, cur: "EUR", forp: "", note: "Smells great, lasts forever, cheaper per 100ml.", up: 8, ts: Date.now() - 2 * 864e5, seed: true },
    { id: "s3", user: "Jess", name: "Fragrance-free family lotion (1L)", cat: "Skin care", price: 7.5, cur: "GBP", forp: "Pink 'for her' moisturiser", note: "Dermatologist-recommended and a fraction of the price.", up: 5, ts: Date.now() - 864e5, seed: true }];
  const SEED_RATINGS = { "post:s1": { Priya: 5, Maya: 4 }, "post:s2": { Maya: 5 }, "post:s3": { Jess: 4, Priya: 5, Lena: 4 } };
  const rinfo = key => { const r = Object.assign({}, SEED_RATINGS[key] || {}, S.ratings[key] || {}), v = Object.values(r); return { avg: v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0, n: v.length, mine: (S.ratings[key] || {})[me()] || 0 }; };
  function renderClub() {
    const all = S.posts.concat(SEED_POSTS).sort((a, b) => b.ts - a.ts);
    $("posts").innerHTML = all.map(p => { const r = rinfo("post:" + p.id), up = p.up + (S.seedUp[p.id] || 0);
      return `<div class="card post ${p.photo ? "" : "noimg"}">${p.photo ? `<div class="thumb"><img src="${esc(p.photo)}" alt=""></div>` : ""}<div>
        <span class="tag">${esc(p.cat)}</span><b>${esc(p.name)}</b> · ${ML.money(+p.price, p.cur)}
        ${p.forp ? `<div class="meta">swap for: ${esc(p.forp)}</div>` : ""}<p style="margin:4px 0">${esc(p.note)}</p>
        <div>${stars("post:" + p.id, r.mine)} <small class="meta">${r.n ? r.avg.toFixed(1) + " · " + r.n + " rating" + (r.n > 1 ? "s" : "") : "rate this alternative"}</small></div>
        <div class="meta" style="margin-top:4px">${esc(p.user)} · ${new Date(p.ts).toLocaleDateString()} ${p.seed ? "· demo" : ""} <button class="btn soft sm" data-up="${p.id}" ${S.upvoted.includes(p.id) ? "disabled" : ""}>♥ ${up}</button></div></div></div>`; }).join("");
  }
  const CAT_OPTS = ["Razors", "Hair care", "Skin care", "Deodorant", "Body wash", "Shaving", "Fragrance", "Clothing", "Dry cleaning", "Other"];
  $("pCat").innerHTML = CAT_OPTS.map(c => `<option>${c}</option>`).join("");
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

  // ---------------------------------------------------------------- BOARD
  const DEMO = [["Priya", 840], ["Maya", 610], ["Jess", 470], ["Amara", 330], ["Lena", 180]];
  function renderBoard() {
    const rows = DEMO.map(([n, xp]) => ({ n, xp })).concat([{ n: me(), xp: S.xp, me: true }]).sort((a, b) => b.xp - a.xp);
    $("boardTable").innerHTML = `<tr><th>#</th><th>Pony</th><th>Level</th><th>XP</th></tr>` + rows.map((r, i) => `<tr class="${r.me ? "me" : ""}"><td>${i < 3 ? ["♛", "★", "✦"][i] : i + 1}</td><td>${esc(r.n)}${r.me ? " (you)" : ""}</td><td>${LEVELS[levelOf(r.xp)].n}</td><td>${r.xp}</td></tr>`).join("");
  }

  // ---------------------------------------------------------------- global events
  document.addEventListener("click", e => {
    const t = e.target;
    const open = t.closest("[data-open]"); if (open) return openTwin(open.dataset.open);
    const cat = t.closest("[data-cat]"); if (cat) { H.cat = cat.dataset.cat; H.shown = 24; pills(); return renderGrid(); }
    const mode = t.closest("[data-mode]"); if (mode) { H.mode = mode.dataset.mode; H.shown = 24; pills(); return renderGrid(); }
    const st = t.closest("[data-rate] [data-v]");
    if (st) { const key = st.parentElement.dataset.rate; const first = !(S.ratings[key] || {})[me()]; (S.ratings[key] = S.ratings[key] || {})[me()] = +st.dataset.v; save(); if (first) addXP(3, "thanks for rating ♥"); else toast("Rating updated ♥");
      if (M) openTwin(M); renderClub(); return; }
    const up = t.closest("[data-up]"); if (up) { const id = up.dataset.up; if (S.upvoted.includes(id)) return; S.upvoted.push(id); const sp = S.posts.find(x => x.id === id); if (sp) sp.up++; else S.seedUp[id] = (S.seedUp[id] || 0) + 1; save(); return renderClub(); }
    const tw = t.closest("[data-twin]");
    if (tw) { const a = byCode(tw.dataset.a), b = byCode(tw.dataset.b); matcher.update(matcher.features(a, b), +tw.dataset.twin); S.matcher = matcher.dump(); save(); addXP(3, "the matcher learned from you"); return openTwin(M); }
    const sw = t.closest("[data-swap]");
    if (sw && !sw.disabled) { const a = byCode(sw.dataset.a), b = byCode(sw.dataset.b), saved = +savingFor(a, b).toFixed(2);
      S.swaps.push({ from: a.name.slice(0, 40), to: b.name.slice(0, 40), saved, currency: a.currency, date: today() }); save(); burst(140); addXP(50, `you saved ${ML.money(saved, a.currency)}!`); return openTwin(M); }
    const ap = t.closest("[data-addprice]");
    if (ap) { const code = ap.dataset.addprice, box = ap.parentElement, v = parseFloat(box.querySelector("input").value);
      if (isNaN(v) || v <= 0) return toast("Enter a price first ♥");
      S.prices[code] = { price: v, currency: box.querySelector("select").value }; S.priceAdds++; applyPrices(); save(); renderHero(); addXP(10, "price added, thank you!");
      renderGrid(); if (M) openTwin(M); if ($("v-quest").classList.contains("active")) renderQuest(); }
  });

  const RENDER = { hunt: () => { renderHero(); renderGrid(); }, swipe: () => { if (!cur) showCard(); swipeStats(); }, lab: renderLab, quest: renderQuest, club: renderClub, board: renderBoard };
  $("nav").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    document.querySelectorAll("#nav button,.view").forEach(el => el.classList.remove("active"));
    b.classList.add("active"); $("v-" + b.dataset.view).classList.add("active"); scrollTo({ top: 0 }); RENDER[b.dataset.view]();
  };
  $("nameInput").value = S.name; $("nameInput").oninput = e => { S.name = e.target.value; save(); };

  // ---------------------------------------------------------------- boot
  if (P.length) { trainDetector({ epochs: 25, lr: 0.8 }, false); }
  $("dataStamp").textContent = DATA ? `data pulled ${new Date(DATA.meta.fetchedAt).toLocaleDateString()} · ${P.length} products` : "no data file yet";
  pills(); hud(); RENDER.hunt(); renderBoard();
  window.addEventListener("resize", () => $("v-lab").classList.contains("active") && drawChart());
})();
