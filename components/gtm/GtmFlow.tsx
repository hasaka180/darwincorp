"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./gtm.css";

/**
 * The GTM engineering system as a node diagram: sources → pipelines →
 * warehouse → AI agents → API workflows → human approval → customer, with
 * the feedback loop back into the warehouse. One stage at a time lights up and
 * its annotation draws in; the tabs underneath carry the full explanation
 * (and are the keyboard / screen-reader route, since the drawing is
 * decorative). Two drawings: a wide one for desktop and a tall one for
 * phones and tablets, so the labels stay readable instead of shrinking.
 *
 * Stage copy follows the GTM film's voice-over (Dec 2026); the stills are
 * frames from that film, made with the studio's OpenHiggsfield pipeline.
 */

type Stage = {
  id: string;
  n: string;
  verb: string;
  title: string;
  /** One line for the drawing's annotation. Keep it under ~24 characters. */
  line: string;
  body: string;
  chips: string[];
  img: string;
  alt: string;
};

export const STAGES: Stage[] = [
  {
    id: "collect",
    n: "01",
    verb: "Collect",
    title: "Data pipelines",
    line: "Every source, piped in",
    body: "Pipelines carry information from your website, ad campaigns, CRM and sales conversations: visits, form fills, deals and replies. Each feed is cleaned and de-duplicated on the way in, on a schedule rather than by hand.",
    chips: ["Website tracking", "Ad platforms", "CRM sync"],
    img: "/assets/gtm/collect.webp",
    alt: "A hand plugs a cable into an old telephone switchboard, connecting one line to the next",
  },
  {
    id: "unify",
    n: "02",
    verb: "Unify",
    title: "One warehouse",
    line: "One source of truth",
    body: "Everything lands in one central warehouse with shared definitions: one record per account, one meaning for a qualified lead, and one view of the funnel that marketing and sales both trust.",
    chips: ["Data model", "Identity matching", "Dashboards"],
    img: "/assets/gtm/unify.webp",
    alt: "Aerial view of many river streams converging into one deep channel",
  },
  {
    id: "analyse",
    n: "03",
    verb: "Analyse",
    title: "AI agents",
    line: "Find the opportunities",
    body: "AI agents read the warehouse to find opportunities: accounts showing intent, segments that convert and leads that stall. AI coding agents also help our engineers build the workflows that act on them, faster.",
    chips: ["Intent signals", "Lead scoring", "Segmentation"],
    img: "/assets/gtm/analyse.webp",
    alt: "A Jacquard loom weaving a pattern from a chain of punched cards in a beam of light",
  },
  {
    id: "act",
    n: "04",
    verb: "Act",
    title: "API workflows",
    line: "Leads, content, journeys",
    body: "Workflows act through APIs in the tools you already use: enriching and scoring leads, routing them to the right person, drafting content, personalising pages and starting customer journeys.",
    chips: ["Enrichment", "Routing", "Personalisation"],
    img: "/assets/gtm/act.webp",
    alt: "Hands lift a freshly printed sheet marked with a coral ring from a printing press",
  },
  {
    id: "approve",
    n: "05",
    verb: "Approve",
    title: "Human approval",
    line: "A person signs off",
    body: "Before anything reaches a customer, a person approves it. Messages, offers and budgets pass a review step that your team controls, so automation adds speed without adding risk.",
    chips: ["Review queues", "Brand checks", "Audit trail"],
    img: "/assets/gtm/approve.webp",
    alt: "A person reviews work on a laptop by a window at dusk",
  },
  {
    id: "learn",
    n: "06",
    verb: "Learn",
    title: "Feedback loop",
    line: "Results feed back in",
    body: "Every action creates new information. Replies, conversions and revenue flow back into the warehouse, so every result informs the next decision and growth becomes a continuous process of learning.",
    chips: ["Attribution", "Experiments", "Reporting"],
    img: "/assets/gtm/learn.webp",
    alt: "A circular concrete walkway forms a continuous loop above a misty valley",
  },
];

/** How long each stage stays lit while the diagram plays itself. */
const STEP_MS = 3400;

type NodeKey = "pipe" | "wh" | "ai" | "api" | "ok" | "cust";
type Pt = { x: number; y: number };

const ICON: Record<NodeKey, { d: string; fill?: boolean }> = {
  pipe: { d: "M3 7h5c3.5 0 4.5 5 8 5h5M3 17h5c3.5 0 4.5-5 8-5" },
  wh: { d: "M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3Zm0 0v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" },
  ai: { d: "M12 2c.7 4.8 4.5 8.6 9.3 9.3-4.8.7-8.6 4.5-9.3 9.3-.7-4.8-4.5-8.6-9.3-9.3C7.5 10.6 11.3 6.8 12 2Z", fill: true },
  api: { d: "M8 4C6 4 5 5 5 7v2c0 1.6-.9 3-2 3 1.1 0 2 1.4 2 3v2c0 2 1 3 3 3M16 4c2 0 3 1 3 3v2c0 1.6.9 3 2 3-1.1 0-2 1.4-2 3v2c0 2-1 3-3 3" },
  ok: { d: "M6.5 12.5l3.8 3.8 7.2-8.3" },
  cust: { d: "M12 11.5a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6ZM5 20.5c0-3.8 3.1-6.2 7-6.2s7 2.4 7 6.2" },
};

/** The node each stage's annotation points at (the loop has its own anchor). */
const STAGE_NODE: (NodeKey | null)[] = ["pipe", "wh", "ai", "api", "ok", null];

type Note = { lead: string; dot: Pt; tx: number; ty: number };
type Layout = {
  key: "wide" | "tall";
  w: number;
  h: number;
  r: number;
  /** Line heights between the annotation's label, title and line. */
  lh: [number, number];
  src: (Pt & { label: string; lx: number; ly: number; anchor: "end" | "middle" })[];
  node: Record<NodeKey, Pt>;
  srcEdge: (s: Pt) => string;
  chain: (a: Pt, b: Pt) => string;
  loop: string;
  note: (i: number, at: Pt | null) => Note;
  cust: { x: number; y: number; anchor: "middle" | "start" };
};

// Desktop: left to right, annotations raised above each node like HUD flags.
const WY = 262;
const WIDE: Layout = (() => {
  const r = 30;
  const node: Record<NodeKey, Pt> = {
    pipe: { x: 300, y: WY }, wh: { x: 500, y: WY }, ai: { x: 700, y: WY },
    api: { x: 900, y: WY }, ok: { x: 1090, y: WY }, cust: { x: 1226, y: WY },
  };
  const loopDepth = 236;
  // Lowest point of the loop's cubic, where its annotation hangs.
  const low = { x: (node.cust.x + node.wh.x) / 2, y: WY + r + 0.75 * (loopDepth - r) };
  return {
    key: "wide", w: 1300, h: 600, r, lh: [26, 22],
    src: ["Website", "Ads", "CRM", "Sales"].map((label, i) => {
      const y = WY - 150 + i * 100;
      return { x: 104, y, label, lx: 86, ly: y + 5, anchor: "end" as const };
    }),
    node,
    srcEdge: (s) => `M ${s.x + 8} ${s.y} C ${s.x + 100} ${s.y}, ${node.pipe.x - 120} ${WY}, ${node.pipe.x - r - 4} ${WY}`,
    chain: (a, b) => `M ${a.x + r + 4} ${a.y} L ${b.x - r - 4} ${b.y}`,
    loop: `M ${node.cust.x} ${WY + r + 4} C ${node.cust.x} ${WY + loopDepth}, ${node.wh.x} ${WY + loopDepth}, ${node.wh.x} ${WY + r + 10}`,
    note: (_i, at) => at
      ? { lead: `M ${at.x} ${WY - r - 10} V ${WY - 156}`, dot: { x: at.x, y: WY - 156 }, tx: at.x + 14, ty: WY - 146 }
      : { lead: `M ${low.x} ${low.y + 4} V ${low.y + 52}`, dot: { x: low.x, y: low.y + 52 }, tx: low.x + 14, ty: low.y + 46 },
    cust: { x: node.cust.x, y: WY - r - 16, anchor: "middle" },
  };
})();

// Phones and tablets: top to bottom, annotations to the right, loop on the left.
const TX = 104;
const TALL: Layout = (() => {
  const r = 24;
  const y0 = 172;
  const gap = 108;
  const keys: NodeKey[] = ["pipe", "wh", "ai", "api", "ok", "cust"];
  const node = Object.fromEntries(keys.map((k, i) => [k, { x: TX, y: y0 + i * gap }])) as Record<NodeKey, Pt>;
  return {
    key: "tall", w: 360, h: y0 + 5 * gap + 64, r, lh: [21, 19],
    src: ["Website", "Ads", "CRM", "Sales"].map((label, i) => {
      const x = 48 + i * 88;
      return { x, y: 44, label, lx: x, ly: 76, anchor: "middle" as const };
    }),
    node,
    srcEdge: (s) => `M ${s.x} ${s.y + 8} C ${s.x} ${s.y + 62}, ${TX} ${node.pipe.y - 74}, ${TX} ${node.pipe.y - r - 4}`,
    chain: (a, b) => `M ${a.x} ${a.y + r + 4} L ${b.x} ${b.y - r - 4}`,
    loop: `M ${TX - r - 4} ${node.cust.y} C ${TX - 104} ${node.cust.y}, ${TX - 104} ${node.wh.y}, ${TX - r - 10} ${node.wh.y}`,
    // The loop's annotation sits beside the customer node, where the loop starts.
    note: (_i, at) => {
      const p = at ?? node.cust;
      return { lead: `M ${TX + r + 8} ${p.y} H ${TX + r + 30}`, dot: { x: TX + r + 30, y: p.y }, tx: TX + r + 40, ty: p.y - 14 };
    },
    cust: { x: TX, y: node.cust.y + r + 22, anchor: "middle" },
  };
})();

function diamond(s: number) {
  return `M 0 ${-s} L ${s} 0 L 0 ${s} L ${-s} 0 Z`;
}

function Diagram({ L, active, motion, onPick }: { L: Layout; active: number; motion: boolean; onPick: (i: number) => void }) {
  const id = (s: string) => `gtmf-${L.key}-${s}`;
  const { node } = L;
  const edges = [
    ...L.src.map((s, i) => ({ k: `s${i}`, d: L.srcEdge(s), stage: 0 })),
    { k: "e1", d: L.chain(node.pipe, node.wh), stage: 1 },
    { k: "e2", d: L.chain(node.wh, node.ai), stage: 2 },
    { k: "e3", d: L.chain(node.ai, node.api), stage: 3 },
    { k: "e4", d: L.chain(node.api, node.ok), stage: 4 },
    { k: "e5", d: L.chain(node.ok, node.cust), stage: 4 },
  ];
  const lit = (k: NodeKey) =>
    k === "cust" ? active >= 4 : k === "wh" ? active === 1 || active === 5 : STAGE_NODE[active] === k;
  const stageOf = (k: NodeKey) => (k === "cust" ? 5 : STAGE_NODE.indexOf(k));

  return (
    <svg className={`gtmf-svg gtmf-svg--${L.key}`} viewBox={`0 0 ${L.w} ${L.h}`} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={id("halo")}>
          <stop offset="0" stopColor="#ff5b3a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ff5b3a" stopOpacity="0" />
        </radialGradient>
        <marker id={id("arrow")} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0 10 5 0 10z" className="gtmf-arrow" />
        </marker>
      </defs>

      {edges.map((e) => (
        <g key={e.k} className={`gtmf-edge${e.stage === active ? " is-hot" : ""}`}>
          <path id={id(e.k)} d={e.d} className="gtmf-edge__base" />
          <path d={e.d} className="gtmf-edge__flow" />
        </g>
      ))}
      <g className={`gtmf-edge gtmf-edge--loop${active === 5 ? " is-hot" : ""}`}>
        <path id={id("loop")} d={L.loop} className="gtmf-edge__base" markerEnd={`url(#${id("arrow")})`} />
        <path d={L.loop} className="gtmf-edge__flow" />
      </g>

      {/* Data packets travelling the edges. SMIL, so it runs in every
          browser; left out entirely for reduced motion. Negative begins
          stagger them without parking dots at the origin first. */}
      {motion && (
        <g className="gtmf-packets">
          {edges.map((e, i) => (
            <circle key={e.k} r={L.key === "wide" ? 3.2 : 2.6} className="gtmf-packet">
              <animateMotion dur="1.8s" repeatCount="indefinite" begin={`${-(i * 0.37).toFixed(2)}s`}>
                <mpath href={`#${id(e.k)}`} />
              </animateMotion>
            </circle>
          ))}
          {[0, 1].map((j) => (
            <circle key={`loop${j}`} r={L.key === "wide" ? 3.2 : 2.6} className="gtmf-packet gtmf-packet--loop">
              <animateMotion dur="4.2s" repeatCount="indefinite" begin={`${-j * 2.1}s`}>
                <mpath href={`#${id("loop")}`} />
              </animateMotion>
            </circle>
          ))}
        </g>
      )}

      {L.src.map((s) => (
        <g key={s.label} className={`gtmf-src${active === 0 ? " is-on" : ""}`} onClick={() => onPick(0)}>
          <circle cx={s.x} cy={s.y} r={7} className="gtmf-src__dot" />
          <text x={s.lx} y={s.ly} textAnchor={s.anchor} className="gtmf-src__label">{s.label}</text>
        </g>
      ))}

      {(Object.keys(node) as NodeKey[]).map((k) => (
        <g
          key={k}
          className={`gtmf-node${lit(k) ? " is-on" : ""}`}
          transform={`translate(${node[k].x} ${node[k].y})`}
          onClick={() => onPick(stageOf(k))}
        >
          <circle r={L.r + 22} className="gtmf-node__halo" fill={`url(#${id("halo")})`} />
          {k === "ok"
            ? <path d={diamond(L.r * 1.2)} className="gtmf-node__disc" />
            : <circle r={L.r} className="gtmf-node__disc" />}
          <g transform={`scale(${(L.r / 27).toFixed(3)}) translate(-12 -12)`}>
            <path d={ICON[k].d} className={ICON[k].fill ? "gtmf-node__icon gtmf-node__icon--fill" : "gtmf-node__icon"} />
          </g>
        </g>
      ))}
      <text x={L.cust.x} y={L.cust.y} textAnchor={L.cust.anchor} className="gtmf-src__label gtmf-cust">Customer</text>

      {STAGES.map((s, i) => {
        const at = STAGE_NODE[i] ? node[STAGE_NODE[i]!] : null;
        const n = L.note(i, at);
        return (
          <g key={s.id} className={`gtmf-note${i === active ? " is-on" : ""}`} onClick={() => onPick(i)}>
            <path d={n.lead} pathLength={1} className="gtmf-note__lead" />
            <circle cx={n.dot.x} cy={n.dot.y} r={2.6} className="gtmf-note__dot" />
            <text x={n.tx} y={n.ty} className="gtmf-note__k">{`${s.n} · ${s.verb.toUpperCase()}`}</text>
            <text x={n.tx} y={n.ty + L.lh[0]} className="gtmf-note__t">{s.title}</text>
            <text x={n.tx} y={n.ty + L.lh[0] + L.lh[1]} className="gtmf-note__l">{s.line}</text>
          </g>
        );
      })}
    </svg>
  );
}

export default function GtmFlow() {
  const ref = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [motion, setMotion] = useState(false);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setMotion(!reduce);
    if (reduce) setPlaying(false);
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // One timeout per stage, restarted on every change, so the tab's progress
  // bar (a CSS animation keyed to the stage) and the step stay in time.
  useEffect(() => {
    if (!playing || !inView) return;
    const t = setTimeout(() => setActive((a) => (a + 1) % STAGES.length), STEP_MS);
    return () => clearTimeout(t);
  }, [active, playing, inView]);

  // Keep the active tab visible in the scrolling tab row on phones, without
  // scrolling the page itself.
  useEffect(() => {
    const row = tabsRef.current;
    const tab = row?.children[active] as HTMLElement | undefined;
    if (!row || !tab || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({ left: tab.offsetLeft - row.clientWidth / 2 + tab.offsetWidth / 2, behavior: "smooth" });
  }, [active]);

  const pick = useCallback((i: number) => {
    setActive(i);
    setPlaying(false);
  }, []);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    const to = e.key === "Home" ? 0 : e.key === "End" ? STAGES.length - 1 : step ? (active + step + STAGES.length) % STAGES.length : -1;
    if (to < 0) return;
    e.preventDefault();
    pick(to);
    (tabsRef.current?.children[to] as HTMLElement | undefined)?.focus();
  };

  return (
    <div ref={ref} className={`gtmf${playing && inView ? " is-playing" : ""}`} style={{ ["--gtmf-step" as string]: `${STEP_MS}ms` }}>
      <div className="gtmf-figure">
        <Diagram L={WIDE} active={active} motion={motion} onPick={pick} />
        <Diagram L={TALL} active={active} motion={motion} onPick={pick} />
      </div>

      <div className="gtmf-controls">
        <div ref={tabsRef} className="gtmf-tabs" role="tablist" aria-label="Stages of a GTM engineering system" onKeyDown={onKey}>
          {STAGES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              id={`gtmf-tab-${s.id}`}
              aria-selected={i === active}
              aria-controls={`gtmf-panel-${s.id}`}
              tabIndex={i === active ? 0 : -1}
              className={`gtmf-tab${i === active ? " is-on" : ""}${i < active ? " is-done" : ""}`}
              onClick={() => pick(i)}
            >
              <span className="gtmf-tab__n">{s.n}</span>
              <span className="gtmf-tab__v">{s.verb}</span>
              <span className="gtmf-tab__bar" aria-hidden="true"><span key={`${active}-${i}`} /></span>
            </button>
          ))}
        </div>
        <button type="button" className="gtmf-play" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>
          {playing ? "Pause" : "Play"}
          <span className="gtmf-sr"> the walkthrough</span>
        </button>
      </div>

      <div className="gtmf-panels">
        {STAGES.map((s, i) => (
          <div
            key={s.id}
            role="tabpanel"
            id={`gtmf-panel-${s.id}`}
            aria-labelledby={`gtmf-tab-${s.id}`}
            aria-hidden={i !== active}
            className={`gtmf-panel${i === active ? " is-on" : ""}`}
          >
            <span className="gtmf-panel__img">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.img} alt={s.alt} width={640} height={800} loading="lazy" decoding="async" />
            </span>
            <div className="gtmf-panel__text">
              <span className="gtmf-panel__k">{s.n} / {s.verb}</span>
              <h3 className="gtmf-panel__t">{s.title}</h3>
              <p className="gtmf-panel__p">{s.body}</p>
              <ul className="gtmf-chips">{s.chips.map((c) => <li key={c}>{c}</li>)}</ul>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
