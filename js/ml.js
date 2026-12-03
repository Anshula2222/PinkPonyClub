// Pink Pony Club — tiny from-scratch ML (no libraries, runs in the browser).
//
// Model 1 · PinkDetector: logistic regression (SGD, L2, class-weighted) over bag-of-words.
//   Trained on REAL products. Label = product is marketed to women (weak supervision from keywords/category tags).
//   The label keywords themselves are MASKED from the input, so the model must learn the *other* words
//   that correlate with "pink" marketing (floral, silk, satin, ...). That also lets it spot "sneaky pink" products.
//
// Model 2 · TwinMatcher: online logistic regression over 4 pair features (text similarity, same brand,
//   size similarity, category overlap). It learns from the user's swipes (human-in-the-loop, uncertainty sampling).
(function () {
  const STOP = new Set("the and for with pour de la le les du des en et a au aux of to in x ml g oz kg l cl pack set new ve und mit per un une el los las il di da".split(" "));
  const MASK = new Set(("women woman womens femme femmes elle her hers lady ladies girl girls feminine feminin kadin damen donna mujer mulher femenino dames vrouw she venus " +
    "men man mens homme hommes lui him male boy boys masculine masculin erkek herren uomo hombre homem masculino heren mannen his").split(" "));
  const norm = s => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i");
  const tokens = (text, mask = true) => norm(text).split(/[^a-z0-9]+/).filter(t => t.length > 1 && !/^\d+$/.test(t) && !STOP.has(t) && !(mask && MASK.has(t)));
  const sigmoid = z => 1 / (1 + Math.exp(-z));
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rand = (() => { let s = 42; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; })();

  const textOf = p => [p.name, p.brand, (p.tags || []).join(" ")].join(" ");

  // ---------------- Model 1 ----------------
  class PinkDetector {
    constructor() { this.vocab = new Map(); this.w = new Float32Array(0); this.b = 0; this.trained = false; }

    featuresOf(p) {
      const t = [...new Set(tokens(textOf(p)))];
      const ids = t.map(x => this.vocab.get(x)).filter(i => i !== undefined);
      const v = ids.length ? 1 / Math.sqrt(ids.length) : 0;
      return { ids, v };
    }

    // Returns a trainer you step one epoch at a time (so the UI can animate the loss curve).
    trainer(products, { epochs = 20, lr = 0.8, l2 = 1e-4 } = {}) {
      const rows = products.map(p => ({ p, y: p.gender === "women" ? 1 : 0, test: hash(p.code) % 5 === 0 }));
      const train = rows.filter(r => !r.test), test = rows.filter(r => r.test);
      // vocab from training rows only (min count 2)
      const counts = new Map();
      for (const r of train) for (const t of new Set(tokens(textOf(r.p)))) counts.set(t, (counts.get(t) || 0) + 1);
      this.vocab = new Map(); for (const [t, c] of counts) if (c >= 2) this.vocab.set(t, this.vocab.size);
      this.w = new Float32Array(this.vocab.size); this.b = 0;
      for (const r of rows) r.f = this.featuresOf(r.p);
      const nPos = train.filter(r => r.y).length, nNeg = train.length - nPos;
      const posW = Math.min(6, Math.max(1, nNeg / Math.max(1, nPos)));
      const self = this; let e = 0;
      const evalSet = set => {
        let loss = 0, tp = 0, fp = 0, fn = 0, ok = 0;
        for (const r of set) {
          const p = self.score(r.f), pr = p > 0.5 ? 1 : 0;
          loss += -(r.y ? posW * Math.log(p + 1e-9) : Math.log(1 - p + 1e-9));
          if (pr === r.y) ok++; if (pr && r.y) tp++; else if (pr && !r.y) fp++; else if (!pr && r.y) fn++;
        }
        const prec = tp / Math.max(1, tp + fp), rec = tp / Math.max(1, tp + fn);
        return { loss: loss / Math.max(1, set.length), acc: ok / Math.max(1, set.length), prec, rec, f1: prec + rec ? 2 * prec * rec / (prec + rec) : 0 };
      };
      return {
        epochs, nTrain: train.length, nTest: test.length, nPos, vocab: this.vocab.size,
        baseline: 1 - test.filter(r => r.y).length / Math.max(1, test.length),
        get done() { return e >= epochs; },
        epoch() {
          e++;
          const rate = lr / (1 + 0.08 * e);
          for (let i = train.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [train[i], train[j]] = [train[j], train[i]]; }
          for (const r of train) {
            const p = self.score(r.f), g = (p - r.y) * (r.y ? posW : 1);
            for (const id of r.f.ids) self.w[id] -= rate * (g * r.f.v + l2 * self.w[id]);
            self.b -= rate * g * 0.1;
          }
          self.trained = true;
          return { epoch: e, train: evalSet(train), test: evalSet(test) };
        },
      };
    }

    score(f) { let z = this.b; for (const id of f.ids) z += this.w[id] * f.v; return sigmoid(z); }
    predict(p) { return this.trained ? this.score(this.featuresOf(p)) : 0; }
    predictText(text) { return this.predict({ name: text, brand: "", tags: [], code: "x" }); }
    explain(text) {
      const f = this.featuresOf({ name: text, brand: "", tags: [] });
      const names = [...this.vocab.keys()]; const inv = new Map([...this.vocab].map(([t, i]) => [i, t]));
      return f.ids.map(id => ({ word: inv.get(id), push: this.w[id] * f.v })).sort((a, b) => Math.abs(b.push) - Math.abs(a.push)).slice(0, 6);
    }
    topWords(k = 14) {
      const inv = [...this.vocab.keys()];
      const idx = inv.map((_, i) => i).sort((a, b) => this.w[b] - this.w[a]);
      return { pink: idx.slice(0, k).map(i => ({ word: inv[i], w: this.w[i] })), other: idx.slice(-k).reverse().map(i => ({ word: inv[i], w: this.w[i] })) };
    }
  }

  // ---------------- Model 2 ----------------
  const FEATURE_NAMES = ["Name similarity", "Same brand", "Size similarity", "Category overlap"];
  class TwinMatcher {
    constructor(saved) {
      this.w = saved?.w || [2.6, 1.0, 1.2, 1.6]; this.b = saved?.b ?? -2.4;
      this.n = saved?.n || 0; this.recent = saved?.recent || [];
      this.idf = new Map(); this.vecs = new Map();
    }
    dump() { return { w: this.w, b: this.b, n: this.n, recent: this.recent }; }
    reset() { Object.assign(this, new TwinMatcher()); }
    fit(products) { // idf over masked tokens
      const df = new Map(); const N = products.length;
      for (const p of products) for (const t of new Set(tokens(p.name + " " + (p.tags || []).join(" ")))) df.set(t, (df.get(t) || 0) + 1);
      this.idf = new Map([...df].map(([t, c]) => [t, Math.log((N + 1) / (c + 1)) + 1]));
      this.vecs.clear();
    }
    vec(p) {
      let v = this.vecs.get(p.code); if (v) return v;
      const tf = new Map(); for (const t of tokens(p.name + " " + (p.tags || []).join(" "))) tf.set(t, (tf.get(t) || 0) + 1);
      let n = 0; v = new Map(); for (const [t, c] of tf) { const x = c * (this.idf.get(t) || 1); v.set(t, x); n += x * x; }
      n = Math.sqrt(n) || 1; for (const [t, x] of v) v.set(t, x / n);
      this.vecs.set(p.code, v); return v;
    }
    features(a, b) {
      const va = this.vec(a), vb = this.vec(b); let cos = 0;
      for (const [t, x] of va) { const y = vb.get(t); if (y) cos += x * y; }
      const sameBrand = a.brand && norm(a.brand) === norm(b.brand) ? 1 : 0;
      const size = a.q && b.q && a.q.type === b.q.type ? Math.min(a.q.base, b.q.base) / Math.max(a.q.base, b.q.base) : 0;
      const ta = new Set(tokens((a.tags || []).join(" "))), tb = new Set(tokens((b.tags || []).join(" ")));
      let inter = 0; for (const t of ta) if (tb.has(t)) inter++;
      const cat = ta.size + tb.size - inter ? inter / (ta.size + tb.size - inter) : 0;
      return [cos, sameBrand, size, cat];
    }
    prob(f) { return sigmoid(this.b + f.reduce((s, x, i) => s + x * this.w[i], 0)); }
    update(f, y, lr = 0.5) {
      const p = this.prob(f); const g = y - p;
      this.w = this.w.map((w, i) => w + lr * g * f[i]); this.b += lr * g * 0.5; this.n++;
      this.recent.push((p > 0.5 ? 1 : 0) === y ? 1 : 0); if (this.recent.length > 20) this.recent.shift();
    }
    get recentAcc() { return this.recent.length ? this.recent.reduce((a, b) => a + b, 0) / this.recent.length : null; }
    // best non-women twins for a pink product
    twins(p, pool, k = 3) {
      return pool.filter(c => c.code !== p.code && c.gender !== "women" && c.cat === p.cat)
        .map(c => { const f = this.features(p, c); return { c, f, s: this.prob(f) }; })
        .sort((a, b) => b.s - a.s).slice(0, k);
    }
  }

  // ---------------- price helpers ----------------
  function unitPrice(p) {
    if (!p.price || !p.q) return null;
    return p.price / p.q.base * (p.q.type === "count" ? 1 : 100);
  }
  const unitLabel = p => !p.q ? "" : p.q.type === "count" ? "per item" : p.q.type === "vol" ? "per 100 ml" : "per 100 g";
  const SYM = { EUR: "€", GBP: "£", USD: "$", CHF: "CHF ", CAD: "C$", AUD: "A$", TRY: "₺", SEK: "kr ", PLN: "zł " };
  const money = (n, cur) => (SYM[cur] ?? (cur ? cur + " " : "")) + n.toFixed(2);
  const comparable = (a, b) => a.price && b.price && a.currency === b.currency && a.q && b.q && a.q.type === b.q.type;

  // Real "pink tax" gap: for every women-marketed product with a price, compare its unit price to the best-matching priced twin.
  function gapStats(matcher, products) {
    const priced = products.filter(p => p.price && p.q);
    const pool = priced.filter(p => p.gender !== "women");
    const byCat = {}; const pairs = [];
    for (const p of priced.filter(p => p.gender === "women")) {
      const cands = matcher.twins(p, pool, 40).filter(t => comparable(p, t.c) && t.s > 0.3);
      if (!cands.length) continue;
      const t = cands[0]; const gap = unitPrice(p) / unitPrice(t.c) - 1;
      pairs.push({ pink: p, twin: t.c, gap });
      (byCat[p.cat] = byCat[p.cat] || []).push(gap);
    }
    const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
    return { pairs, byCat: Object.entries(byCat).map(([cat, g]) => ({ cat, n: g.length, mean: mean(g) })).sort((a, b) => b.mean - a.mean), overall: pairs.length ? mean(pairs.map(p => p.gap)) : null };
  }

  window.PPC_ML = { PinkDetector, TwinMatcher, FEATURE_NAMES, tokens, unitPrice, unitLabel, money, comparable, gapStats, norm };
})();
