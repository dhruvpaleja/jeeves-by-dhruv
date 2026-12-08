import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { run, runAll, routeAt, fmt, POLICY } from "./pipeline.js";
import { SAMPLE, TEST_RATES, TWIST } from "./samples.js";

const ease = [0.22, 1, 0.36, 1];
const M = `${import.meta.env.BASE_URL}m/`;
const JOB = "https://jobs.lever.co/tryjeeves/ded9e04e-f18e-4d4c-ae43-4b7882c6200b";
const SRC = "https://github.com/dhruvpaleja/jeeves-by-dhruv/blob/main/src/pipeline.js";
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const FLAG = { MX: "🇲🇽", BR: "🇧🇷", CO: "🇨🇴", US: "🇺🇸", UK: "🇬🇧" };
const HERO_WORDS = ["in pesos.", "in reais.", "in pounds.", "in dollars."];
const RESULTS = runAll(SAMPLE.invoices.map((i) => i.text), { txns: SAMPLE.txns, rates: TEST_RATES });

function useSmoothScroll() {
  useEffect(() => {
    if (reduced()) return;
    let lenis, id = 0, alive = true;
    const onClick = (e) => {
      const a = e.target.closest('a[href^="#"]');
      const href = a?.getAttribute("href");
      if (!a || !href || href === "#" || !lenis) return;
      const el = document.querySelector(href);
      if (el) { e.preventDefault(); lenis.scrollTo(el, { offset: -80 }); }
    };
    import("lenis").then(({ default: Lenis }) => {
      if (!alive) return;
      lenis = new Lenis({ lerp: 0.1 });
      const raf = (t) => { lenis.raf(t); id = requestAnimationFrame(raf); };
      id = requestAnimationFrame(raf);
    });
    document.addEventListener("click", onClick);
    return () => { alive = false; cancelAnimationFrame(id); lenis?.destroy(); document.removeEventListener("click", onClick); };
  }, []);
}

/* today's rates, read live; the matching itself uses a frozen copy so the test never moves */
function useRates() {
  const [r, setR] = useState({ rates: null, at: null, live: false });
  useEffect(() => {
    let off = false;
    fetch("https://open.er-api.com/v6/latest/USD").then((x) => x.json()).then((j) => {
      if (!off && j?.rates) setR({ rates: j.rates, at: j.time_last_update_utc, live: true });
    }).catch(() => {});
    return () => { off = true; };
  }, []);
  return r;
}

function Reveal({ children, delay = 0, className = "", y = 22, ...rest }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y, filter: "blur(8px)" }} whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.9, delay, ease }} {...rest}>
      {children}
    </motion.div>
  );
}

function RotatingWord({ word }) {
  return (
    <span className="relative inline-block h-[1.02em] overflow-hidden whitespace-nowrap align-top">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={word} className="gold-text inline-block" initial={{ y: "100%", opacity: 0, filter: "blur(6px)" }} animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
          exit={{ y: "-100%", opacity: 0, filter: "blur(6px)", transition: { duration: 0.25, ease: "easeIn" } }} transition={{ duration: 0.55, ease }}>{word}</motion.span>
      </AnimatePresence>
    </span>
  );
}

const BTN = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full transition duration-300 active:scale-[.97]";

function ConceptStrip() {
  return (
    <div className="fixed inset-x-0 top-0 z-[60] flex h-7 items-center justify-center bg-gold px-3 text-center text-[12px] font-medium leading-none text-ink">
      <span>Concept by <a href="https://dhruvpaleja.vercel.app" className="underline underline-offset-2">Dhruv Paleja</a>, not an official Jeeves site</span>
    </div>
  );
}

function Nav() {
  return (
    <header className="fixed inset-x-0 top-7 z-50 border-b border-white/8 bg-ink/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between px-4 sm:px-6">
        <a href="#top" className="text-[17px] font-bold tracking-[-0.03em]">Receipt desk <span className="font-medium text-sand/60">for Jeeves</span></a>
        <nav className="flex items-center gap-1 text-[15px]">
          <a href="#try" className="hidden rounded-full px-3 py-2 text-sand/80 hover:text-paper sm:inline">Try it</a>
          <a href="#test" className="hidden rounded-full px-3 py-2 text-sand/80 hover:text-paper sm:inline">The test</a>
          <a href="#ship" className="hidden rounded-full px-3 py-2 text-sand/80 hover:text-paper md:inline">How I&rsquo;d ship it</a>
          <a href={JOB} className={`${BTN} ml-1 bg-gold px-4 py-2 font-medium text-ink hover:bg-gold-soft`}>The open role</a>
        </nav>
      </div>
    </header>
  );
}

/* the live element: the sample month streams through the real pipeline */
function LiveDesk({ fx }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reduced()) { setN(8); return; }
    const t = setInterval(() => setN((x) => x + 1), 2300);
    return () => clearInterval(t);
  }, []);
  const order = useMemo(() => [0, 9, 24, 17, 30, 1, 13, 33, 2, 25, 18, 4, 31, 10, 34, 5], []);
  const shown = Array.from({ length: Math.min(n + 1, 5) }, (_, k) => order[(n - k + order.length * 9) % order.length]);
  const isRev = (i) => routeAt(RESULTS[i], 0.8) === "review";
  const done = n + 1;
  const sent = Array.from({ length: done }, (_, j) => isRev(order[j % order.length])).filter(Boolean).length;
  const filed = done - sent;
  return (
    <div className="card-glow relative overflow-hidden rounded-[22px] border border-white/10 bg-char/90 p-4 backdrop-blur sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[14px] text-sand/80"><span className="pulse inline-block h-2 w-2 rounded-full bg-gold" />Reading sample invoices, live</p>
        <p className="tnum text-[13px] text-sand/60">{filed} filed · {sent} to you</p>
      </div>
      <ul className="mt-4 space-y-2">
        <AnimatePresence initial={false}>
          {shown.map((i, k) => {
            const inv = SAMPLE.invoices[i], r = RESULTS[i], route = routeAt(r, 0.8);
            const usd = fx && r.inv.total != null ? r.inv.total / (fx[r.inv.currency] || 1) : null;
            return (
              <motion.li key={`${n - k}-${i}`} layout initial={{ opacity: 0, y: -18, filter: "blur(6px)" }} animate={{ opacity: 1 - k * 0.16, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease }}
                className="flex items-center gap-3 rounded-[14px] border border-white/6 bg-white/[.03] px-3 py-2.5">
                <span className="text-[20px]" aria-hidden="true">{FLAG[inv.cc]}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">{r.inv.vendor}</span>
                  <span className="tnum block text-[13px] text-sand/55">{fmt(r.inv.total, r.inv.currency)}{usd != null && r.inv.currency !== "USD" ? ` · about US$${usd.toFixed(0)} today` : ""}</span>
                </span>
                {k === 0 && !reduced() ? (
                  <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className={`chip ${route === "auto" ? "chip-ok" : "chip-you"}`}>{route === "auto" ? "Filed" : "To you"}</motion.span>
                ) : <span className={`chip ${route === "auto" ? "chip-ok" : "chip-you"}`}>{route === "auto" ? "Filed" : "To you"}</span>}
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}

function Rates({ live }) {
  const r = live.rates;
  const rows = [["MXN", "🇲🇽"], ["BRL", "🇧🇷"], ["COP", "🇨🇴"], ["GBP", "🇬🇧"], ["EUR", "🇪🇺"]];
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-sand/60">
      <span>{live.live ? "Today’s rates, live:" : "Loading today’s rates…"}</span>
      {r && rows.map(([c, f]) => <span key={c} className="tnum">{f} 1 USD = {r[c] < 100 ? r[c].toFixed(2) : Math.round(r[c]).toLocaleString("en-US")} {c}</span>)}
    </div>
  );
}

function Hero({ live }) {
  const [w, setW] = useState(0);
  useEffect(() => { if (reduced()) return; const t = setInterval(() => setW((x) => (x + 1) % HERO_WORDS.length), 2400); return () => clearInterval(t); }, []);
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 160]);
  const o = useTransform(scrollYProgress, [0, 0.8], [0.55, 0]);
  return (
    <section id="top" ref={ref} className="relative overflow-hidden px-4 pb-16 pt-[128px] sm:px-6 sm:pb-24 sm:pt-[150px]">
      <motion.video style={{ y, opacity: o }} className="pointer-events-none absolute right-[-12%] top-[90px] w-[78%] max-w-[980px] mix-blend-screen" src={`${M}cards.mp4`} poster={`${M}cards.jpg`} autoPlay muted loop playsInline aria-hidden="true" />
      <div className="relative mx-auto grid max-w-[1240px] gap-10 lg:grid-cols-[1.25fr_1fr] lg:items-end">
        <div>
          <Reveal><p className="text-[15px] text-sand/70">A working demo for the AI Engineer role, India, remote</p></Reveal>
          <motion.h1 initial={{ opacity: 0, y: 30, filter: "blur(12px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 1.1, ease }}
            className="mt-4 font-bold leading-[0.95] tracking-[-0.05em] [font-size:clamp(2.7rem,7.2vw,6.4rem)]">
            Every receipt,<br />matched <RotatingWord word={HERO_WORDS[w]} />
          </motion.h1>
          <Reveal delay={0.15}>
            <p className="mt-6 max-w-[560px] text-[18px] leading-relaxed text-sand/80 sm:text-[19px]">
              Your site says it well: <span className="text-paper">&ldquo;Our AI reads the invoice, categorizes it and ties it to the transaction. You only review what breaks policy.&rdquo;</span> So I built a small version of that you can try, and a test that shows when it should ask a person.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#try" className={`${BTN} bg-gold px-6 py-3.5 text-[16px] font-medium text-ink hover:bg-gold-soft`}>Try it on an invoice</a>
              <a href="#test" className={`${BTN} border border-white/15 px-6 py-3.5 text-[16px] hover:bg-white/6`}>Drag the review bar</a>
            </div>
            <Rates live={live} />
          </Reveal>
        </div>
        <Reveal delay={0.25}><LiveDesk fx={live.rates || TEST_RATES} /></Reveal>
      </div>
    </section>
  );
}

const MEDIA = [
  ["v", "net"], ["i", "ledger"], ["v", "coins"], ["i", "policy"], ["i", "f-net-1"], ["v", "cards"], ["i", "numbers"], ["i", "f-coins-1"], ["i", "team"], ["i", "f-cards-1"],
];
function Marquee() {
  const items = [...MEDIA, ...MEDIA];
  return (
    <section aria-label="Jeeves product shots" className="border-y border-white/8 py-6">
      <div className="overflow-hidden">
        <div className="flex w-max gap-4 [animation:ticker_60s_linear_infinite] hover:[animation-play-state:paused]">
          {items.map(([t, n], k) => (
            <div key={k} className="h-[150px] w-[260px] shrink-0 overflow-hidden rounded-[16px] border border-white/8 bg-char sm:h-[190px] sm:w-[330px]">
              {t === "v" ? <video src={`${M}${n}.mp4`} poster={`${M}${n}.jpg`} autoPlay muted loop playsInline className="h-full w-full object-cover" aria-hidden="true" />
                : <img src={`${M}${n}.jpg`} alt="" loading="lazy" className="h-full w-full object-cover" />}
            </div>
          ))}
        </div>
      </div>
      <p className="mx-auto mt-3 max-w-[1240px] px-4 text-[13px] text-sand/50 sm:px-6">Jeeves&rsquo;s own product shots and films, from tryjeeves.com</p>
    </section>
  );
}

const PICKS = [
  [0, "Clean, Mexico"], [10, "Card says PAG*, Brazil"], [25, "Bad NIT, Colombia"], [30, "Tip added, Mexico"], [18, "Paid in pesos, UK"], [13, "Smudged scan, US"], [33, "Alcohol, Mexico"],
];
const STEPS = [
  ["Read", "Pull the supplier, tax ID, date, currency and amounts."],
  ["Check", "Add it up, test the tax ID's check digit, look for duplicates."],
  ["Sort", "Pick the expense category."],
  ["Match", "Find the card swipe, across currencies and posting delays."],
  ["Policy", "One rule set, the same in every country."],
  ["Decide", "File it, or hand it to a person, with the reason."],
];

function StepCard({ k, title, help, children, state }) {
  const color = state === "bad" ? "border-flag/50" : state === "warn" ? "border-gold/50" : "border-white/10";
  return (
    <motion.div layout className={`rounded-[16px] border ${color} bg-white/[.03] p-4`}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[16px] font-bold tracking-[-0.02em]"><span className="tnum mr-2 text-sand/45">{k + 1}</span>{title}</p>
        <p className="hidden text-[12px] text-sand/45 sm:block">{help}</p>
      </div>
      <div className="mt-2 text-[14px] leading-relaxed text-sand/85">{children}</div>
    </motion.div>
  );
}

function Try() {
  const [pick, setPick] = useState(0);
  const [text, setText] = useState(SAMPLE.invoices[PICKS[0][0]].text);
  const [th, setTh] = useState(0.8);
  const choose = (k) => { setPick(k); setText(SAMPLE.invoices[PICKS[k][0]].text); };
  const seen = useMemo(() => (SAMPLE.invoices[PICKS[pick][0]].twist === "duplicate" ? [] : []), [pick]);
  const r = useMemo(() => run(text, { txns: SAMPLE.txns, rates: TEST_RATES, seen, threshold: th }), [text, th, seen]);
  const i = r.inv;
  return (
    <section id="try" className="px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto max-w-[1240px]">
        <Reveal>
          <h2 className="font-bold leading-[0.98] tracking-[-0.045em] [font-size:clamp(2rem,4.6vw,3.8rem)]">Try it on an invoice.</h2>
          <p className="mt-4 max-w-[640px] text-[18px] leading-relaxed text-sand/75">Pick one, or type over it. Change a number, break the tax ID, add a beer. Every step reruns as you type, right here in your browser.</p>
        </Reveal>
        <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Sample invoices">
          {PICKS.map(([, label], k) => (
            <button key={label} role="tab" aria-selected={pick === k} onClick={() => choose(k)}
              className={`${BTN} border px-4 py-2 text-[14px] ${pick === k ? "border-gold bg-gold text-ink" : "border-white/12 text-sand/80 hover:border-white/30"}`}>{label}</button>
          ))}
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="min-w-0">
            <div className="paper relative rounded-[18px] p-5 text-ink shadow-2xl sm:p-6">
              <p className="mb-2 text-[12px] font-medium text-ink/50">Invoice text (a made-up sample, edit freely)</p>
              <textarea value={text} onChange={(e) => setText(e.target.value)} spellCheck="false" rows={9} aria-label="Invoice text"
                className="tnum w-full resize-y rounded-[10px] border border-ink/10 bg-white/60 p-3 font-mono text-[14px] leading-relaxed outline-none focus:border-gold-deep" />
              <p className="mt-3 text-[13px] text-ink/60">{TWIST[SAMPLE.invoices[PICKS[pick][0]].twist]}</p>
            </div>
            <div className="mt-5 rounded-[16px] border border-white/10 p-4">
              <label className="flex items-center justify-between text-[14px] text-sand/80" htmlFor="th1">Ask a person below <span className="tnum font-bold text-gold">{Math.round(th * 100)}% sure</span></label>
              <input id="th1" type="range" min="0.5" max="0.99" step="0.01" value={th} onChange={(e) => setTh(Number(e.target.value))} className="mt-3 w-full" />
            </div>
          </div>
          <div className="grid min-w-0 gap-3">
            <StepCard k={0} title={STEPS[0][0]} help={STEPS[0][1]} state={i.confidence < 0.85 ? "warn" : "ok"}>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5">
                <dt className="text-sand/50">Supplier</dt><dd className="truncate">{i.vendor || "?"}</dd>
                <dt className="text-sand/50">{i.taxIdType || "Tax ID"}</dt><dd className="tnum truncate">{i.taxId || "?"}</dd>
                <dt className="text-sand/50">Date</dt><dd className="tnum">{i.date || "?"}</dd>
                <dt className="text-sand/50">Total</dt><dd className="tnum">{fmt(i.total, i.currency)} <span className="text-sand/50">({fmt(i.subtotal, i.currency)} + {fmt(i.tax, i.currency)} tax)</span></dd>
              </dl>
              {i.notes.length > 0 && <p className="mt-1 text-gold">{i.notes.join(" ")}</p>}
            </StepCard>
            <StepCard k={1} title={STEPS[1][0]} help={STEPS[1][1]} state={r.checks.some((c) => !c.ok) ? "bad" : "ok"}>
              <ul>{r.checks.map((c) => <li key={c.label} className={c.ok ? "" : "text-flag"}>{c.ok ? "✓" : "✕"} {c.label}</li>)}</ul>
            </StepCard>
            <StepCard k={2} title={STEPS[2][0]} help={STEPS[2][1]} state={r.cat.confidence < 0.8 ? "warn" : "ok"}>
              <p><span className="font-bold text-paper">{r.cat.category}</span>. {r.cat.why}</p>
            </StepCard>
            <StepCard k={3} title={STEPS[3][0]} help={STEPS[3][1]} state={!r.match.tx ? "bad" : r.match.confidence < 0.85 ? "warn" : "ok"}>
              {r.match.tx ? <p><span className="tnum text-paper">{r.match.tx.descriptor}, {fmt(r.match.tx.amount, r.match.tx.currency)}, {r.match.tx.date}</span><br />{r.match.why}</p> : <p className="text-flag">{r.match.why}</p>}
            </StepCard>
            <StepCard k={4} title={STEPS[4][0]} help={STEPS[4][1]} state={r.policy.length ? "bad" : "ok"}>
              {r.policy.length ? <ul>{r.policy.map((p) => <li key={p} className="text-flag">✕ {p}</li>)}</ul> : <p>✓ Within policy: {POLICY.map((p) => p.text.toLowerCase()).join(" ")}</p>}
            </StepCard>
            <motion.div layout className={`rounded-[16px] p-4 ${r.route === "auto" ? "bg-gold text-ink" : "border border-flag/60 bg-flag/10"}`}>
              <p className="text-[16px] font-bold tracking-[-0.02em]"><span className="tnum mr-2 opacity-50">6</span>{r.route === "auto" ? "Filed on its own" : "Sent to you"} <span className="tnum ml-2 font-medium opacity-70">{Math.round(r.confidence * 100)}% sure</span></p>
              <p className="mt-1 text-[14px]">{r.reason}</p>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* the wow: drag the bar and watch 36 invoices move between "filed" and "sent to you" */
function Test() {
  const [th, setTh] = useState(0.9);
  const [hover, setHover] = useState(null);
  const rows = SAMPLE.invoices.map((inv, k) => ({ inv, r: RESULTS[k], route: routeAt(RESULTS[k], th) }));
  const caught = rows.filter((x) => x.route === "review" && x.inv.truth === "review").length;
  const missed = rows.filter((x) => x.route === "auto" && x.inv.truth === "review").length;
  const extra = rows.filter((x) => x.route === "review" && x.inv.truth === "auto").length;
  const filed = rows.filter((x) => x.route === "auto").length;
  const focus = hover != null ? rows[hover] : null;
  const Dot = ({ x, k }) => {
    const bad = x.inv.truth === "review";
    const cls = x.route === "auto" ? (bad ? "dot-miss" : "dot-ok") : bad ? "dot-caught" : "dot-extra";
    return (
      <motion.button layout layoutId={x.inv.id} transition={{ type: "spring", stiffness: 380, damping: 32 }} onMouseEnter={() => setHover(k)} onFocus={() => setHover(k)} onClick={() => setHover(k)}
        aria-label={`${x.inv.vendor}: ${TWIST[x.inv.twist]}`} className={`dot ${cls} ${hover === k ? "dot-on" : ""}`}>
        <span aria-hidden="true">{FLAG[x.inv.cc]}</span>
      </motion.button>
    );
  };
  return (
    <section id="test" className="relative px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto max-w-[1240px]">
        <Reveal>
          <h2 className="max-w-[900px] font-bold leading-[0.98] tracking-[-0.045em] [font-size:clamp(2rem,4.6vw,3.8rem)]">When should it ask a person?</h2>
          <p className="mt-4 max-w-[680px] text-[18px] leading-relaxed text-sand/75">I wrote 36 invoices from five countries and hid 13 problems in them: a wrong total, bad tax IDs, a tip, a duplicate, a beer, a swipe at the wrong shop. Drag the bar. Too low and problems slip through. Too high and your team checks clean receipts all day.</p>
        </Reveal>
        <div className="mt-10 rounded-[24px] border border-white/10 bg-char/70 p-4 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="w-full max-w-[520px]">
              <label htmlFor="th2" className="flex items-baseline justify-between text-[15px] text-sand/80">Ask a person when it is less than <span className="tnum font-bold text-gold [font-size:clamp(1.8rem,3.4vw,2.6rem)] tracking-[-0.04em]">{Math.round(th * 100)}%</span></label>
              <input id="th2" type="range" min="0.5" max="0.99" step="0.01" value={th} onChange={(e) => setTh(Number(e.target.value))} className="mt-3 w-full" />
            </div>
            <dl className="tnum grid grid-cols-2 gap-x-8 gap-y-2 text-[15px] sm:grid-cols-4">
              <div><dt className="text-sand/55">Filed alone</dt><dd className="text-[28px] font-bold tracking-[-0.03em]">{filed}</dd></div>
              <div><dt className="text-sand/55">Problems caught</dt><dd className="text-[28px] font-bold tracking-[-0.03em] text-gold">{caught}<span className="text-[16px] text-sand/45"> of 13</span></dd></div>
              <div><dt className="text-sand/55">Problems missed</dt><dd className={`text-[28px] font-bold tracking-[-0.03em] ${missed ? "text-flag" : ""}`}>{missed}</dd></div>
              <div><dt className="text-sand/55">Clean, but checked</dt><dd className="text-[28px] font-bold tracking-[-0.03em]">{extra}</dd></div>
            </dl>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {[["auto", "Filed on its own"], ["review", "Sent to you"]].map(([lane, title]) => (
              <div key={lane} className={`min-w-0 rounded-[18px] border p-4 ${lane === "auto" ? "border-white/10" : "border-gold/30 bg-gold/[.04]"}`}>
                <p className="text-[15px] font-bold">{title}</p>
                <div className="mt-3 flex min-h-[112px] flex-wrap content-start gap-2">
                  {rows.map((x, k) => (x.route === lane ? <Dot key={x.inv.id} x={x} k={k} /> : null))}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-sand/60">
            <span className="flex items-center gap-2"><i className="dot dot-ok !h-4 !w-4" />clean</span>
            <span className="flex items-center gap-2"><i className="dot dot-caught !h-4 !w-4" />problem, caught</span>
            <span className="flex items-center gap-2"><i className="dot dot-miss !h-4 !w-4" />problem, missed</span>
            <span className="flex items-center gap-2"><i className="dot dot-extra !h-4 !w-4" />clean, checked anyway</span>
          </div>
          <div className="mt-5 min-h-[76px] rounded-[14px] border border-white/8 p-4 text-[14px] leading-relaxed" aria-live="polite">
            {focus ? (
              <p><span className="font-bold text-paper">{FLAG[focus.inv.cc]} {focus.inv.vendor}.</span> {TWIST[focus.inv.twist]} <span className="text-sand/60">It was {Math.round(focus.r.confidence * 100)}% sure{focus.r.hard ? `, and stopped it anyway: ${focus.r.hardReason}` : "."}</span></p>
            ) : <p className="text-sand/55">Point at any dot to see that invoice and why it went where it did.</p>}
          </div>
        </div>
        <Reveal><p className="mt-5 max-w-[760px] text-[15px] leading-relaxed text-sand/60">Some checks stop an invoice no matter the bar: totals that don&rsquo;t add up, a failed check digit, a duplicate, a policy break, no swipe at all. The bar only decides the in-between cases, like a tip or a swipe at the wrong shop. On this set, around 75% catches all 13 with no clean receipt checked. On your real data the number would be different, and finding it is the job.</p></Reveal>
      </div>
    </section>
  );
}

const SHIP = [
  ["Let a model read, keep the rules in code", "An LLM turns any invoice, in any layout or language, into the same JSON. Then the checks on this page run on that JSON as plain code: sums, check digits, duplicates, matching, policy. The model reads; it never approves."],
  ["Every correction becomes a test", "When finance fixes a category or a match, that invoice joins the test set. Each prompt or model change runs against it before it ships, so accuracy can only go up."],
  ["One bar per country, set from data", "Mexico, Brazil and Colombia receipts look nothing alike. I'd tune the review bar per country and per category from real outcomes, and watch it every week."],
  ["Watch cost and drift", "Log every read with its confidence, cost and the final human answer. A dashboard shows when a supplier's layout changes and accuracy drops, before finance notices."],
];
function Ship() {
  return (
    <section id="ship" className="px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto max-w-[1240px]">
        <Reveal><h2 className="max-w-[900px] font-bold leading-[0.98] tracking-[-0.045em] [font-size:clamp(2rem,4.6vw,3.8rem)]">How I&rsquo;d ship it at Jeeves, in my first month.</h2></Reveal>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {SHIP.map(([h, p], k) => (
            <Reveal key={h} delay={k * 0.06} className="rounded-[18px] border border-white/10 p-6 sm:p-7">
              <p className="tnum text-[14px] text-gold">Week {k + 1}</p>
              <p className="mt-3 text-[22px] font-bold tracking-[-0.03em]">{h}</p>
              <p className="mt-2 text-[16px] leading-relaxed text-sand/70">{p}</p>
            </Reveal>
          ))}
        </div>
        <Reveal><p className="mt-6 text-[15px] text-sand/60">The demo is about 300 lines of plain JavaScript. <a href={SRC} className="text-gold underline underline-offset-4">Read the code</a>.</p></Reveal>
      </div>
    </section>
  );
}

function Me() {
  return (
    <section id="me" className="px-3 pb-16 sm:px-6 sm:pb-24">
      <div className="relative mx-auto max-w-[1240px] overflow-hidden rounded-[28px] bg-gold px-5 py-14 text-ink sm:px-12 sm:py-20">
        <video src={`${M}net.mp4`} autoPlay muted loop playsInline aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-[.12] mix-blend-multiply" />
        <div className="relative grid gap-10 lg:grid-cols-[1.1fr_1fr]">
          <Reveal>
            <p className="text-[15px] font-medium text-ink/65">For the AI Engineer role, India, remote</p>
            <h2 className="mt-4 font-bold leading-[0.95] tracking-[-0.05em] [font-size:clamp(2.2rem,5vw,4.2rem)]">I&rsquo;d rather show you than tell you.</h2>
            <p className="mt-5 max-w-[520px] text-[18px] leading-relaxed text-ink/75">I&rsquo;m Dhruv, 20, from Mumbai. I&rsquo;m applying on your Lever page too, and I can join immediately.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href={JOB} className={`${BTN} bg-ink px-5 py-3 text-[16px] text-paper hover:bg-char`}>AI Engineer at Jeeves</a>
              <a href="https://github.com/dhruvpaleja" className={`${BTN} border border-ink/25 px-5 py-3 text-[16px] hover:bg-ink/8`}>GitHub</a>
              <a href="https://dhruvpaleja.vercel.app" className={`${BTN} border border-ink/25 px-5 py-3 text-[16px] hover:bg-ink/8`}>My work</a>
              <a href="https://www.linkedin.com/in/dhruvpaleja" className={`${BTN} border border-ink/25 px-5 py-3 text-[16px] hover:bg-ink/8`}>LinkedIn</a>
            </div>
          </Reveal>
          <Reveal delay={0.1} className="space-y-3">
            {[
              ["I ship AI that talks to real people", "I co-founded Soul Yatri and built its backend, including an AI calling agent. The app is used by 5,000 astrologers."],
              ["Five years of building", "TypeScript, React, Node and Python, from side projects to production."],
              ["I think about the person on the other end", "From 15 I was Head of Communications at Go Shoonya and did 600+ interviews."],
              ["I'm still learning, fast", "B.Tech in AI, finishing in 2028. Remote, full time, on your hours."],
            ].map(([h, p]) => (
              <div key={h} className="rounded-[16px] border border-ink/12 bg-paper/50 p-4 backdrop-blur sm:p-5">
                <p className="text-[16px] font-bold">{h}</p>
                <p className="mt-1 text-[15px] leading-snug text-ink/70">{p}</p>
              </div>
            ))}
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export default function App() {
  useSmoothScroll();
  const live = useRates();
  return (
    <>
      <ConceptStrip />
      <Nav />
      <main>
        <Hero live={live} />
        <Marquee />
        <Try />
        <Test />
        <Ship />
        <Me />
      </main>
      <footer className="px-5 pb-10 text-center text-[13px] leading-relaxed text-sand/45 sm:px-8">
        Unsolicited concept by Dhruv Paleja, not affiliated with Jeeves. Product shots and films belong to Jeeves, used from tryjeeves.com for this review. Every invoice, shop, tax ID and card swipe here is made up. The demo runs in your browser and sends nothing anywhere. Exchange rates from open.er-api.com.
      </footer>
    </>
  );
}
