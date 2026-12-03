// Headless sanity test: loads the real data + ML module in Node and checks the models actually learn.
//   node scripts/selftest.mjs
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx = { window: {}, console }; vm.createContext(ctx);
for (const f of ["data/real-data.js", "js/ml.js"]) vm.runInContext(readFileSync(join(root, f), "utf8"), ctx);
const { PPC_DATA: D, PPC_ML: ML } = ctx.window;
const P = D.products;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };

console.log("products", P.length, "women", P.filter(p => p.gender === "women").length, "men", P.filter(p => p.gender === "men").length,
  "priced", P.filter(p => p.price).length, "with image", P.filter(p => p.img).length);
ok(P.length > 500, "enough real products");

const det = new ML.PinkDetector(); const tr = det.trainer(P, { epochs: 25, lr: 0.8 });
let first, last; while (!tr.done) { const r = tr.epoch(); first ??= r; last = r; }
console.log("loss", first.test.loss.toFixed(3), "->", last.test.loss.toFixed(3), "| test F1", last.test.f1.toFixed(2), "acc", last.test.acc.toFixed(2), "baseline", tr.baseline.toFixed(2));
ok(last.train.loss < first.train.loss, "training loss decreases");
ok(last.test.f1 > 0.3, "held-out F1 beats chance");
const t = det.topWords(10); console.log("pink words:", t.pink.map(x => x.word).join(", ")); console.log("other words:", t.other.map(x => x.word).join(", "));
ok(det.predictText("rose silk floral moisturizing") !== det.predictText("sport ultra strong"), "predictions differ by text");

const m = new ML.TwinMatcher(); m.fit(P);
const p = P.find(p => p.gender === "women" && p.img);
const tw = m.twins(p, P, 3); console.log("twin for:", p.name, "->", tw.map(x => x.c.name + " (" + x.s.toFixed(2) + ")"));
ok(tw.length > 0, "matcher returns twins");
const f = tw[0].f, before = m.prob(f); for (let i = 0; i < 10; i++) m.update(f, 0); ok(m.prob(f) < before, "matcher learns from 'no' swipes");
const g = ML.gapStats(new ML.TwinMatcher(), P); console.log("gap pairs", g.pairs.length, "overall", g.overall, g.byCat);
