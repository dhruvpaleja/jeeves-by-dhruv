/* 36 made-up invoices and the card swipes they should match. Names, IDs and amounts are invented for this demo.
   13 carry a planted problem (the "truth" a finance person would want to see); the rest are fine, some of them messy on purpose. */
import { cnpjMake, nitDigit, gbVatMake } from "./pipeline.js";

function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const R = rng(20261208);
const digits = (n) => Array.from({ length: n }, () => Math.floor(R() * 10)).join("");
const pick = (a) => a[Math.floor(R() * a.length)];

/* frozen for the test so the score never moves; the live feed uses today's rates */
export const TEST_RATES = { USD: 1, MXN: 18.2, BRL: 5.4, COP: 3950, GBP: 0.79, EUR: 0.93 };

const C = {
  MX: { cur: "MXN", tax: 0.16, city: "CDMX", vendors: [["Papelería Central", "Hojas, carpetas y tóner"], ["Hotel Reforma Centro", "Hospedaje 2 noches"], ["Gasolinera Insurgentes", "Gasolina magna 40 L"], ["Cafetería La Condesa", "Almuerzo de equipo"], ["Vuelos Pacífico", "Vuelo CDMX - MTY"]] },
  BR: { cur: "BRL", tax: 0.18, city: "SAO PAULO", vendors: [["Papelaria Pinheiros", "Papel A4 e canetas"], ["Hotel Paulista Plaza", "Diária executiva"], ["Posto Rebouças", "Combustível 35 L"], ["Restaurante Vila Madalena", "Almoço com cliente"], ["Nuvem Software Ltda", "Assinatura mensal"]] },
  CO: { cur: "COP", tax: 0.19, city: "BOGOTA", vendors: [["Papelería La 85", "Resmas y marcadores"], ["Hotel Chapinero 93", "Hospedaje 1 noche"], ["Café Usaquén", "Almuerzo de trabajo"], ["Transportes Andino", "Taxi aeropuerto"], ["Software Andes SAS", "Licencia anual"]] },
  US: { cur: "USD", tax: 0.08875, city: "NEW YORK", vendors: [["Brooklyn Office Supply", "Paper, toner, folders"], ["Harbor Hotel NYC", "1 night"], ["Midtown Diner", "Team lunch"], ["CloudDesk Inc", "Monthly subscription"]] },
  UK: { cur: "GBP", tax: 0.2, city: "LONDON", vendors: [["Thames Stationers", "Printer paper and pens"], ["Camden Hotel", "1 night"], ["Shoreditch Coffee Co", "Client coffee and cake"]] },
};
const BASE_AMT = { MXN: [300, 6000], BRL: [60, 1200], COP: [60000, 900000], USD: [20, 400], GBP: [15, 300] };

const pad = (n) => String(n).padStart(2, "0");
function money(v, cc) {
  if (cc === "CO") return Math.round(v).toLocaleString("de-DE");
  if (cc === "BR") return v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function taxId(cc, bad) {
  if (cc === "BR") { let id = cnpjMake(digits(8) + "0001"); if (bad) id = id.slice(0, -1) + ((Number(id.slice(-1)) + 3) % 10); return `CNPJ: ${id}`; }
  if (cc === "CO") { const b = "9" + digits(8); let d = nitDigit(b); if (bad) d = (d + 4) % 10; return `NIT: ${b.slice(0, 3)}.${b.slice(3, 6)}.${b.slice(6)}-${d}`; }
  if (cc === "MX") { const L = "ABCDEFGHJKLMNPRSTUVWXYZ".split(""); const p = pick(L) + pick(L) + pick(L); const ymd = bad ? "26" + pick(["13", "14", "15"]) + pad(1 + Math.floor(R() * 28)) : "1" + pick(["2", "5", "8"]) + pad(1 + Math.floor(R() * 12)) + pad(1 + Math.floor(R() * 28)); return `RFC: ${p}${ymd}${pick(L)}${digits(1)}${pick(["A", "1", "7"])}`; }
  if (cc === "UK") { let id = gbVatMake(digits(7)); if (bad) id = id.slice(0, -1) + ((Number(id.slice(-1)) + 5) % 10); return `VAT reg no: ${id}`; }
  return `EIN: ${digits(2)}-${digits(7)}`;
}
function smudge(s) { return s.replace(/0/, "O").replace(/1/, "l"); }

function invoiceText(cc, v, item, date, sub, tax, total, id, { noisy, extra } = {}) {
  const cur = C[cc].cur;
  const d = new Date(date + "T12:00:00");
  const ds = cc === "US" ? date : `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  const m = (x) => (noisy ? smudge(money(x, cc)) : money(x, cc));
  const L = {
    MX: [v, id, `Fecha: ${ds}`, `${item}${extra ? `, ${extra}` : ""}`, `Subtotal: $ ${m(sub)}`, `IVA 16%: $ ${m(tax)}`, `${noisy ? "T0tal" : "Total"}: $ ${m(total)} MXN`],
    BR: [v, id, `Data de emissão: ${ds}`, `${item}${extra ? `, ${extra}` : ""}`, `Valor dos produtos: R$ ${m(sub)}`, `ICMS 18%: R$ ${m(tax)}`, `Valor total: R$ ${m(total)}`],
    CO: [v, id, `Fecha: ${ds}`, `${item}${extra ? `, ${extra}` : ""}`, `Subtotal: $ ${m(sub)}`, `IVA 19%: $ ${m(tax)}`, `Total a pagar: $ ${m(total)} COP`],
    US: [v, id, `Date: ${ds}`, `${item}${extra ? `, ${extra}` : ""}`, `Subtotal: $${m(sub)}`, `Sales tax 8.875%: $${m(tax)}`, `${noisy ? "Tota1" : "Total"}: $${m(total)}`],
    UK: [v, id, `Date: ${ds}`, `${item}${extra ? `, ${extra}` : ""}`, `Net: £${m(sub)}`, `VAT 20%: £${m(tax)}`, `Total: £${m(total)} GBP`],
  }[cc];
  return { text: L.join("\n"), cur };
}

const PROCESSOR = { MX: "MP *", BR: "PAG*", CO: "PAYU*", US: "SQ *", UK: "SQ *" };
const descriptor = (cc, v, viaProcessor) => (viaProcessor ? PROCESSOR[cc] : "") + v.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9 ]/g, "").slice(0, 18).trim() + " " + C[cc].city;

/* the plan: which invoice gets which twist. "truth" = should a person look at it? */
const PLAN = [
  ["MX", "clean"], ["BR", "clean"], ["CO", "clean"], ["US", "clean"], ["UK", "clean"], ["MX", "clean"], ["BR", "clean"], ["CO", "clean"],
  ["US", "processor"], ["MX", "processor"], ["BR", "processor"], ["CO", "processor"],
  ["MX", "noisy"], ["US", "noisy"], ["BR", "late"], ["UK", "late"], ["CO", "late"],
  ["US", "fxcard"], ["UK", "fxcard"], ["MX", "clean"], ["BR", "clean"], ["UK", "clean"], ["CO", "clean"],
  ["MX", "badsum"], ["BR", "badid"], ["CO", "badid"], ["UK", "badid"],
  ["US", "nocard"], ["BR", "nocard"],
  ["CO", "tip"], ["MX", "tip"],
  ["BR", "wrongshop"], ["US", "wrongshop"],
  ["MX", "alcohol"], ["CO", "bigmeal"],
  ["BR", "duplicate"],
];
const PROBLEMS = new Set(["badsum", "badid", "nocard", "tip", "wrongshop", "alcohol", "bigmeal", "duplicate"]);
export const TWIST = {
  clean: "A normal receipt.", processor: "The card shows a payment company prefix, not the shop's own name.", noisy: "Smudged scan: some numbers read as letters.",
  late: "The card swipe posted a few days after the invoice date.", fxcard: "Paid on a card in another currency.",
  badsum: "Subtotal plus tax doesn't add up to the total.", badid: "The supplier's tax ID fails its check digit.",
  nocard: "No card swipe exists for it.", tip: "The card was charged more than the invoice, a tip was added.",
  wrongshop: "A swipe for the same amount and day exists, but at a different shop.", alcohol: "Alcohol is on the receipt.",
  bigmeal: "A meal over the US$80 limit.", duplicate: "The same invoice was filed twice.",
};

function build() {
  const invoices = [], txns = [];
  let day = 2;
  const used = {};
  PLAN.forEach(([cc, twist], i) => {
    const c = C[cc];
    const list = twist === "alcohol" || twist === "bigmeal" || twist === "tip" ? c.vendors.filter(([v]) => /caf|restaur|diner|coffee/i.test(v)) : twist === "wrongshop" ? c.vendors.filter(([v]) => !/hotel/i.test(v)) : c.vendors;
    used[cc] = (used[cc] || 0) + 1;
    const [vendor, item] = list[(used[cc] + i) % list.length];
    const [lo, hi] = BASE_AMT[c.cur];
    let sub = lo + R() * (hi - lo);
    if (twist === "bigmeal") sub = (c.cur === "COP" ? 520000 : 0) || sub;
    if (twist !== "bigmeal" && /caf|restaur|diner|coffee/i.test(vendor)) sub = Math.min(sub, (TEST_RATES[c.cur] || 1) * 45);
    sub = c.cur === "COP" ? Math.round(sub / 100) * 100 : Math.round(sub * 100) / 100;
    let tax = c.cur === "COP" ? Math.round(sub * c.tax) : Math.round(sub * c.tax * 100) / 100;
    let total = c.cur === "COP" ? sub + tax : Math.round((sub + tax) * 100) / 100;
    const printedTotal = twist === "badsum" ? Math.round((total + (c.cur === "COP" ? 10000 : total * 0.1)) * 100) / 100 : total;
    const date = `2026-11-${pad(day)}`;
    day = day >= 27 ? 2 : day + (i % 2 ? 1 : 0);
    const id = taxId(cc, twist === "badid");
    const { text, cur } = invoiceText(cc, vendor, item, date, sub, tax, printedTotal, id, { noisy: twist === "noisy", extra: twist === "alcohol" ? (cc === "MX" ? "2 cervezas" : "1 wine") : null });
    const inv = { id: `inv-${i + 1}`, cc, twist, truth: PROBLEMS.has(twist) ? "review" : "auto", text, vendor, date };
    if (twist === "duplicate") {
      const first = invoices.find((x) => x.cc === "BR" && x.twist === "clean");
      inv.text = first.text; inv.vendor = first.vendor; inv.date = first.date;
      invoices.push(inv);
      return;
    }
    invoices.push(inv);
    if (twist === "nocard") return;
    let amt = printedTotal, txCur = cur, txDate = date;
    if (twist === "late") txDate = `2026-11-${pad(Math.min(28, Number(date.slice(-2)) + 3))}`;
    if (twist === "fxcard") { txCur = "MXN"; amt = Math.round(((printedTotal / TEST_RATES[cur]) * TEST_RATES.MXN * 1.015) * 100) / 100; }
    if (twist === "tip") amt = cur === "COP" ? Math.round(printedTotal * 1.1) : Math.round(printedTotal * 1.12 * 100) / 100;
    const shop = twist === "wrongshop" ? c.vendors.find(([v]) => v !== vendor && !/hotel/i.test(v))[0] : vendor;
    txns.push({ id: `tx-${i + 1}`, descriptor: descriptor(cc, shop, twist === "processor"), amount: amt, currency: txCur, date: txDate, for: inv.id });
  });
  /* a few swipes with no invoice yet, as any real card feed has */
  txns.push({ id: "tx-x1", descriptor: "UBER TRIP SAO PAULO", amount: 38.9, currency: "BRL", date: "2026-11-20" });
  txns.push({ id: "tx-x2", descriptor: "AWS EMEA", amount: 212.4, currency: "USD", date: "2026-11-01" });
  return { invoices, txns };
}

export const SAMPLE = build();
