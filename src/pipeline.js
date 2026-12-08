/* Receipt desk: a small, honest version of "our AI reads the invoice, categorizes it and ties it to the transaction".
   Everything here runs in the browser with plain code (no model, no key), so anyone can try it.
   In production the "read" step would be an LLM returning JSON; every check after it stays as code. */

/* ---------- money + text helpers ---------- */
const OCR = { O: "0", o: "0", l: "1", I: "1", S: "5", B: "8" };

export function parseAmount(raw) {
  if (raw == null) return { value: null, repairs: 0 };
  let s = String(raw).replace(/[^\dOolISB.,-]/g, "");
  let repairs = 0;
  s = s.replace(/[OolISB]/g, (c) => { repairs++; return OCR[c]; });
  if (!/\d/.test(s)) return { value: null, repairs };
  const lastDot = s.lastIndexOf("."), lastComma = s.lastIndexOf(",");
  let dec = null;
  if (lastDot > -1 && lastComma > -1) dec = lastDot > lastComma ? "." : ",";
  else if (lastComma > -1) dec = /,\d{1,2}$/.test(s) ? "," : null;
  else if (lastDot > -1) dec = /\.\d{1,2}$/.test(s) ? "." : null;
  let clean;
  if (dec === ",") clean = s.replace(/\./g, "").replace(",", ".");
  else if (dec === ".") clean = s.replace(/,/g, "");
  else clean = s.replace(/[.,]/g, "");
  const value = Number(clean);
  return { value: Number.isFinite(value) ? value : null, repairs };
}

export const fmt = (v, cur) => {
  if (v == null) return "?";
  const dp = cur === "COP" ? 0 : 2;
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency: cur || "USD", minimumFractionDigits: dp, maximumFractionDigits: dp }).format(v); }
  catch { return `${v.toFixed(dp)} ${cur}`; }
};

const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();

/* ---------- tax ID checks, one per country ---------- */
export function cnpjValid(id) {
  const d = id.replace(/\D/g, "");
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const calc = (len) => {
    const w = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const s = w.reduce((a, x, i) => a + x * Number(d[i]), 0) % 11;
    return s < 2 ? 0 : 11 - s;
  };
  return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
}
export function cnpjMake(base12) {
  let d = base12;
  for (const len of [12, 13]) {
    const w = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const s = w.reduce((a, x, i) => a + x * Number(d[i]), 0) % 11;
    d += s < 2 ? 0 : 11 - s;
  }
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}
const NIT_W = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];
export function nitDigit(body) {
  const ds = body.split("").reverse();
  const s = ds.reduce((a, x, i) => a + Number(x) * NIT_W[i], 0) % 11;
  return s > 1 ? 11 - s : s;
}
export function nitValid(id) {
  const m = id.replace(/[^\d-]/g, "").match(/^(\d{8,10})-?(\d)$/);
  return !!m && nitDigit(m[1]) === Number(m[2]);
}
export function rfcValid(id) {
  const m = id.toUpperCase().match(/^([A-Z&Ñ]{3,4})(\d{2})(\d{2})(\d{2})([A-Z0-9]{3})$/);
  if (!m) return false;
  const mo = Number(m[3]), dd = Number(m[4]);
  return mo >= 1 && mo <= 12 && dd >= 1 && dd <= 31;
}
export function gbVatValid(id) {
  const d = id.replace(/\D/g, "");
  if (d.length !== 9) return false;
  const s = [8, 7, 6, 5, 4, 3, 2].reduce((a, w, i) => a + w * Number(d[i]), 0);
  const chk = Number(d.slice(7));
  return (s + chk) % 97 === 0 || (s + chk + 55) % 97 === 0;
}
export function gbVatMake(base7) {
  const s = [8, 7, 6, 5, 4, 3, 2].reduce((a, w, i) => a + w * Number(base7[i]), 0);
  let chk = (97 - (s % 97)) % 97;
  const d = base7 + String(chk).padStart(2, "0");
  return `GB ${d.slice(0, 3)} ${d.slice(3, 7)} ${d.slice(7)}`;
}
export const einValid = (id) => /^\d{2}-\d{7}$/.test(id.trim());

/* ---------- step 1: read ---------- */
const LABELS = {
  total: /(total a pagar|valor total|total\s*(?:due|mxn|cop|brl|usd|gbp)?|t0tal|tota1)\s*[:\-]?\s*(?:r\$|\$|£|€|mxn|cop|brl|usd|gbp)?\s*([\dOolISB.,]+)/i,
  subtotal: /(subtotal|sub-total|valor dos produtos|net)\s*[:\-]?\s*(?:r\$|\$|£|€)?\s*([\dOolISB.,]+)/i,
  tax: /(iva(?:\s*\d+%)?|icms(?:\s*\d+%)?|vat(?:\s*\d+%)?|sales tax(?:\s*[\d.]+%)?)\s*[:\-]?\s*(?:r\$|\$|£|€)?\s*([\dOolISB.,]+)/i,
};

export function read(text) {
  const t = text.replace(/\r/g, "");
  const lines = t.split("\n").map((l) => l.trim()).filter(Boolean);
  const notes = [];
  let repairs = 0;
  const out = { vendor: lines[0] || null };

  let currency = null;
  if (/\bR\$|\bBRL\b/i.test(t)) currency = "BRL";
  else if (/\bCOP\b|\bNIT\b/i.test(t)) currency = "COP";
  else if (/\bMXN\b|\bRFC\b/i.test(t)) currency = "MXN";
  else if (/£|\bGBP\b|\bGB\s?\d{3}/i.test(t)) currency = "GBP";
  else if (/€|\bEUR\b/i.test(t)) currency = "EUR";
  else if (/\$|\bUSD\b/.test(t)) currency = "USD";
  out.currency = currency;
  if (!currency) notes.push("No currency found.");

  for (const k of ["total", "subtotal", "tax"]) {
    const line = [...lines].reverse().find((l) => LABELS[k].test(l) && !(k === "total" && /sub/i.test(l)));
    const m = line && line.match(LABELS[k]);
    const p = parseAmount(m?.[2]);
    out[k] = p.value;
    repairs += p.repairs;
    if (p.repairs) notes.push(`Fixed ${p.repairs} smudged character${p.repairs > 1 ? "s" : ""} in the ${k}.`);
  }
  if (/t0tal|tota1/i.test(t)) { repairs++; notes.push("The word Total was smudged."); }

  const date = t.match(/(\d{4})-(\d{2})-(\d{2})/) || t.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (date) out.date = date[1].length === 4 ? `${date[1]}-${date[2]}-${date[3]}` : `${date[3]}-${date[2]}-${date[1]}`;
  else { out.date = null; notes.push("No date found."); }

  const id =
    t.match(/CNPJ[:\s]*([\d./-]{14,18})/i) ? ["CNPJ", t.match(/CNPJ[:\s]*([\d./-]{14,18})/i)[1]] :
    t.match(/NIT[:\s]*([\d.]+-?\d)/i) ? ["NIT", t.match(/NIT[:\s]*([\d.]+-?\d)/i)[1]] :
    t.match(/RFC[:\s]*([A-Z&Ñ]{3,4}\d{6}[A-Z0-9]{3})/i) ? ["RFC", t.match(/RFC[:\s]*([A-Z&Ñ]{3,4}\d{6}[A-Z0-9]{3})/i)[1]] :
    t.match(/VAT reg(?:istration)? no[:.\s]*(GB[\s\d]{9,14})/i) ? ["UK VAT", t.match(/VAT reg(?:istration)? no[:.\s]*(GB[\s\d]{9,14})/i)[1].trim()] :
    t.match(/EIN[:\s]*(\d{2}-\d{7})/i) ? ["EIN", t.match(/EIN[:\s]*(\d{2}-\d{7})/i)[1]] : null;
  out.taxIdType = id?.[0] || null;
  out.taxId = id?.[1] || null;
  if (!id) notes.push("No tax ID found.");

  out.items = lines.slice(1).filter((l) => !/(total|subtotal|iva|icms|vat|tax|fecha|data|date|rfc|cnpj|nit|ein|valor)/i.test(l)).join(" ");

  const found = ["vendor", "currency", "total", "date", "taxId"].filter((k) => out[k] != null).length;
  out.confidence = Math.max(0, Math.min(1, found / 5 - repairs * 0.07));
  out.repairs = repairs;
  out.notes = notes;
  return out;
}

/* ---------- step 2: check ---------- */
export function check(inv, seen = []) {
  const checks = [];
  const add = (ok, label, hard = true) => checks.push({ ok, label, hard });
  if (inv.total != null && inv.subtotal != null && inv.tax != null) {
    const diff = Math.abs(inv.subtotal + inv.tax - inv.total);
    const tol = inv.currency === "COP" ? 1 : 0.011;
    add(diff <= tol, diff <= tol ? "Subtotal plus tax equals the total." : `Subtotal plus tax is off by ${fmt(diff, inv.currency)}.`);
  } else add(false, "Could not read subtotal, tax and total to add them up.");

  if (inv.taxId) {
    const ok =
      inv.taxIdType === "CNPJ" ? cnpjValid(inv.taxId) :
      inv.taxIdType === "NIT" ? nitValid(inv.taxId) :
      inv.taxIdType === "RFC" ? rfcValid(inv.taxId) :
      inv.taxIdType === "UK VAT" ? gbVatValid(inv.taxId) :
      einValid(inv.taxId);
    add(ok, ok ? `${inv.taxIdType} passes its check digit.` : `${inv.taxIdType} ${inv.taxId} fails its check digit.`);
  } else add(false, "No supplier tax ID.");

  const dup = seen.find((s) => s.taxId === inv.taxId && s.total === inv.total && s.date === inv.date);
  add(!dup, dup ? "Same supplier, amount and date as an invoice already filed." : "Not a duplicate.");
  return checks;
}

/* ---------- step 3: sort ---------- */
const CATS = [
  ["Travel", /(aero|vuelo|voo|airline|rail|train|taxi|uber|transporte|viaje|flight|ticket)/i],
  ["Lodging", /(hotel|hostal|pousada|inn|lodge|hospedaje|diaria|noche|night)/i],
  ["Meals", /(restaurante|restaurant|cafe|caf[eé]|coffee|diner|taquer|almuerzo|almo[cç]o|lunch|dinner|cena|jantar|bistro|comida)/i],
  ["Fuel", /(gasolin|posto|combust|fuel|petrol|diesel|gas station)/i],
  ["Software", /(software|cloud|saas|licen|subscription|suscrip|assinatura)/i],
  ["Office", /(papeler|papelaria|office|stationer|toner|papel|supplies|escritorio)/i],
];
export function sort(inv) {
  for (const [cat, re] of CATS) if (re.test(inv.vendor || "")) return { category: cat, confidence: 0.96, why: `Supplier name says ${cat.toLowerCase()}.` };
  for (const [cat, re] of CATS) if (re.test(inv.items || "")) return { category: cat, confidence: 0.78, why: `Line items read like ${cat.toLowerCase()}.` };
  return { category: "Other", confidence: 0.45, why: "Nothing in the invoice says what it was for." };
}

/* ---------- step 4: match to the card swipe ---------- */
const PREFIX = /^(SQ\s?\*|PAYU\s?\*|MP\s?\*|PAG\s?\*|PP\s?\*|TST\s?\*|SP\s?\*)/;
const tokens = (s) => norm(s).replace(PREFIX, "").replace(/[^A-Z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !/^\d+$/.test(w));
function nameScore(a, b) {
  const A = new Set(tokens(a)), B = tokens(b);
  if (!A.size || !B.length) return 0;
  const hit = B.filter((w) => A.has(w) || [...A].some((x) => x.startsWith(w) || w.startsWith(x))).length;
  return hit / Math.min(A.size, B.length);
}
const days = (a, b) => Math.abs((new Date(a) - new Date(b)) / 864e5);

function pair(inv, tx, rates) {
  if (inv.total == null) return null;
  let expected = inv.total, fx = false;
  if (tx.currency !== inv.currency) {
    if (!rates[inv.currency] || !rates[tx.currency]) return null;
    expected = (inv.total / rates[inv.currency]) * rates[tx.currency];
    fx = true;
  }
  const rel = Math.abs(tx.amount - expected) / Math.max(expected, 1);
  const amount = fx ? Math.exp(-Math.max(0, rel - 0.02) / 0.03) : Math.exp(-rel / 0.004);
  const name = nameScore(inv.vendor || "", tx.descriptor);
  const d = inv.date ? days(inv.date, tx.date) : 9;
  const when = d <= 1 ? 1 : d <= 4 ? 0.9 : d <= 7 ? 0.6 : 0.1;
  return { tx, score: amount * 0.5 + name * 0.3 + when * 0.2, amount, name, when, fx, expected, d };
}
function explain(best) {
  if (!best || best.score < 0.45) return { tx: null, confidence: 0, why: "No card swipe looks like this invoice." };
  const why = [];
  why.push(best.amount > 0.95 ? (best.fx ? "Amount matches after currency conversion." : "Amount matches to the cent.") : best.amount > 0.5 ? "Amount is close but not exact." : "Amount is different.");
  why.push(best.name > 0.6 ? "Merchant name matches." : best.name > 0 ? "Merchant name partly matches." : "Merchant name does not match.");
  why.push(best.d <= 1 ? "Same day." : `${Math.round(best.d)} days apart.`);
  return { tx: best.tx, confidence: Math.min(1, best.score), parts: best, why: why.join(" ") };
}
export function match(inv, txns, rates) {
  let best = null;
  for (const tx of txns) { const p = pair(inv, tx, rates); if (p && (!best || p.score > best.score)) best = p; }
  return explain(best);
}
/* many invoices at once: best pairs first, and each swipe can only be used once */
export function matchAll(invs, txns, rates) {
  const all = [];
  invs.forEach((inv, i) => txns.forEach((tx) => { const p = pair(inv, tx, rates); if (p && p.score >= 0.45) all.push([i, p]); }));
  all.sort((a, b) => b[1].score - a[1].score);
  const out = invs.map(() => null), usedTx = new Set();
  for (const [i, p] of all) { if (out[i] || usedTx.has(p.tx.id)) continue; out[i] = p; usedTx.add(p.tx.id); }
  return out.map(explain);
}

/* ---------- step 5: policy, written once for every country ---------- */
export const POLICY = [
  { id: "meals", text: "Meals over US$80 on one receipt need a manager." },
  { id: "alcohol", text: "No alcohol on company money." },
];
const ALCOHOL = /(cerveza|cerveja|vino|vinho|wine|beer|whisk|tequila|mezcal|cachaça|cachaca|gin |vodka|aguardiente|caipirinha)/i;
export function policy(inv, cat, rates) {
  const hits = [];
  const usd = inv.total != null && rates[inv.currency] ? inv.total / rates[inv.currency] : null;
  if (cat.category === "Meals" && usd != null && usd > 80) hits.push(`Meal of about US$${usd.toFixed(0)}, over the US$80 limit.`);
  if (ALCOHOL.test(inv.items || "")) hits.push("Alcohol on the receipt.");
  return hits;
}

/* ---------- step 6: decide ---------- */
function decide(inv, checks, cat, m, pol, threshold) {
  const hardFail = checks.filter((c) => !c.ok);
  const confidence = Math.min(inv.confidence, cat.confidence, m.confidence || 0);
  let route, reason, hard = true;
  if (hardFail.length) reason = hardFail[0].label;
  else if (pol.length) reason = pol[0];
  else if (!m.tx) reason = m.why;
  else { hard = false; reason = null; }
  if (hard) route = "review";
  else if (confidence < threshold) { route = "review"; reason = `Only ${Math.round(confidence * 100)}% sure, below your ${Math.round(threshold * 100)}% bar.`; }
  else { route = "auto"; reason = "Everything checks out, filed on its own."; }
  return { confidence, route, reason, hard };
}
export function run(text, { txns = [], rates = {}, seen = [], threshold = 0.8 } = {}) {
  const inv = read(text);
  const checks = check(inv, seen);
  const cat = sort(inv);
  const m = match(inv, txns, rates);
  const pol = policy(inv, cat, rates);
  return { inv, checks, cat, match: m, policy: pol, ...decide(inv, checks, cat, m, pol, threshold) };
}
/* the whole month in one go, for the test */
export function runAll(texts, { txns = [], rates = {} } = {}) {
  const reads = texts.map(read);
  const ms = matchAll(reads, txns, rates);
  const seen = [];
  return reads.map((inv, i) => {
    const checks = check(inv, seen); seen.push(inv);
    const cat = sort(inv); const pol = policy(inv, cat, rates);
    const base = decide(inv, checks, cat, ms[i], pol, 0);
    return { inv, checks, cat, match: ms[i], policy: pol, confidence: base.confidence, hard: base.hard, hardReason: base.hard ? base.reason : null };
  });
}
export const routeAt = (r, th) => (r.hard ? "review" : r.confidence >= th ? "auto" : "review");
