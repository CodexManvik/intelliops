/* The IntelliOps machine, drawn as a patent plate. Nine stages, in the order the
   code runs them. Each stage has a drawing, a camera box and its own motion
   driven by u in [0,1). */

const NS = "http://www.w3.org/2000/svg";
const svg = document.getElementById("machine");

function el(tag, attrs = {}, parent) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.appendChild(node);
  return node;
}
const path = (p, d, cls = "ln", extra = {}) => el("path", { d, class: cls, ...extra }, p);
const line = (p, x1, y1, x2, y2, cls = "ln") => el("line", { x1, y1, x2, y2, class: cls }, p);
const rect = (p, x, y, width, height, cls = "ln", extra = {}) => el("rect", { x, y, width, height, class: cls, ...extra }, p);
const circle = (p, cx, cy, r, cls = "ln", extra = {}) => el("circle", { cx, cy, r, class: cls, ...extra }, p);
function text(p, x, y, string, cls = "lbl", extra = {}) {
  const node = el("text", { x, y, class: cls, ...extra }, p);
  node.textContent = string;
  return node;
}
/* A reference numeral with its wavy lead line, as patent plates draw them. */
function numeral(p, n, x, y, tx, ty) {
  const mx = (x + tx) / 2, my = (y + ty) / 2;
  path(p, `M${x} ${y}Q${mx - 14} ${my} ${mx} ${my}T${tx} ${ty}`, "thin");
  text(p, tx + (tx >= x ? 6 : -6), ty + 4, n, "num", { "text-anchor": tx >= x ? "start" : "end" });
}
function gear(p, cx, cy, r, teeth) {
  const g = el("g", {}, p);
  let d = "";
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2, step = (Math.PI * 2) / teeth;
    const pt = (ang, rad) => `${(cx + Math.cos(ang) * rad).toFixed(1)} ${(cy + Math.sin(ang) * rad).toFixed(1)}`;
    d += `${i ? "L" : "M"}${pt(a, r)}L${pt(a + step * 0.2, r + 8)}L${pt(a + step * 0.5, r + 8)}L${pt(a + step * 0.7, r)}`;
  }
  path(g, d + "Z", "ln fill");
  circle(g, cx, cy, r * 0.35);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    line(g, cx + Math.cos(a) * r * 0.35, cy + Math.sin(a) * r * 0.35, cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86, "thin");
  }
  return g;
}
const spin = (node, deg, cx, cy) => node.setAttribute("transform", `rotate(${deg.toFixed(1)} ${cx} ${cy})`);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ramp = (u, from, to) => clamp((u - from) / (to - from));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* --- sheet furniture ------------------------------------------------------ */
const defs = el("defs", {}, svg);
const hatch = el("pattern", { id: "hatch", width: 7, height: 7, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
el("line", { x1: 0, y1: 0, x2: 0, y2: 7, class: "hatchline" }, hatch);
const mk = el("marker", { id: "arrow", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, orient: "auto-start-reverse" }, defs);
el("path", { d: "M0 0L10 5L0 10Z", class: "arrowhead" }, mk);

/* The conveyor: one route through the whole machine. */
const ROUTE = "M180 430H330H720H900H1120H1530V905H1345H985H705H435H190";
const routeBase = path(svg, ROUTE, "belt");
path(svg, ROUTE, "belt-core");
const flow = path(svg, ROUTE, "flow");

const stages = [];
function stage(name, box, build) {
  const g = el("g", { class: "stage", "data-stage": name }, svg);
  const update = build(g);
  stages.push({ name, box, g, update });
}

/* 10: intake */
stage("collect", [20, 40, 400, 440], (g) => {
  text(g, 200, 70, "Collect", "title", { "text-anchor": "middle" });
  // pull: a probe reading Prometheus
  path(g, "M62 130h86v46h-86z", "ln fill");
  for (let i = 0; i < 3; i++) line(g, 74, 142 + i * 12, 136, 142 + i * 12, "thin");
  text(g, 105, 120, "Prometheus", "lbl", { "text-anchor": "middle" });
  path(g, "M105 176V232H158V262", "pipe");
  // push: POST /ingest
  path(g, "M300 108l-34 22h12v30h44v-30h12z", "ln fill");
  text(g, 300, 98, "POST /ingest", "lbl", { "text-anchor": "middle" });
  path(g, "M300 160V232H242V262", "pipe");
  // hopper
  path(g, "M120 262H280L228 342V396H172V342Z", "ln fill");
  path(g, "M120 262H280L266 284H134Z", "hatched");
  line(g, 172, 372, 228, 372, "thin");
  rect(g, 150, 396, 100, 22, "ln fill");
  numeral(g, "10", 262, 300, 330, 320);
  const drops = Array.from({ length: 12 }, () => path(g, "M0 -6L6 5H-6Z", "drop"));
  return (u, t) => {
    drops.forEach((d, i) => {
      const p = (t * 0.45 + i / drops.length) % 1;
      const left = i % 2 === 0;
      const x = left ? (p < 0.5 ? 105 : 105 + ramp(p, 0.5, 0.72) * 53) : (p < 0.5 ? 300 : 300 - ramp(p, 0.5, 0.72) * 58);
      const y = p < 0.5 ? 180 + p * 104 : p < 0.72 ? 232 : 232 + ramp(p, 0.72, 1) * 70;
      d.setAttribute("transform", `translate(${x} ${y}) rotate(${p * 420})`);
    });
  };
});

/* 12: detector */
stage("detect", [400, 40, 360, 440], (g) => {
  text(g, 570, 84, "Detect", "title", { "text-anchor": "middle" });
  rect(g, 450, 140, 250, 190, "ln fill");
  rect(g, 462, 152, 226, 166, "thin");
  for (let i = 1; i < 8; i++) line(g, 462 + i * 28, 152, 462 + i * 28, 318, "grid");
  for (let i = 1; i < 6; i++) line(g, 462, 152 + i * 28, 688, 152 + i * 28, "grid");
  line(g, 462, 196, 688, 196, "limit");
  text(g, 450, 128, "dashed line: normal limit", "small", { "text-anchor": "start" });
  const trace = path(g, "", "trace");
  const pen = circle(g, 676, 260, 5, "dot");
  line(g, 700, 176, 730, 176, "ln");
  const flag = path(g, "M730 176V128l-34 12 34 12", "ln fill");
  const wheelA = gear(g, 500, 368, 24, 10), wheelB = gear(g, 650, 368, 24, 10);
  line(g, 500, 330, 500, 344); line(g, 650, 330, 650, 344);
  path(g, "M575 330V430", "thin dash");
  numeral(g, "12", 460, 300, 424, 352);
  return (u, t) => {
    let d = "";
    for (let x = 0; x <= 214; x += 4) {
      const phase = (t * 60 + x) % 330;
      const spike = phase > 250 && phase < 292 ? Math.sin(((phase - 250) / 42) * Math.PI) * 96 : 0;
      const y = 262 + Math.sin((t * 60 + x) / 11) * 7 + Math.sin((t * 60 + x) / 4.3) * 3 - spike;
      d += `${x ? "L" : "M"}${462 + x} ${y.toFixed(1)}`;
      if (x === 212) pen.setAttribute("cy", y.toFixed(1));
    }
    trace.setAttribute("d", d);
    const over = (t * 60 + 214) % 330 > 256 || (t * 60) % 330 < 60;
    flag.classList.toggle("on", over);
    spin(wheelA, t * 90, 500, 368); spin(wheelB, t * 90, 650, 368);
  };
});

/* 14: correlator */
stage("correlate", [760, 40, 360, 440], (g) => {
  text(g, 930, 84, "Correlate", "title", { "text-anchor": "middle" });
  path(g, "M884 126h92l-24 46h-44z", "ln fill");
  circle(g, 930, 262, 90, "ln fill");
  circle(g, 930, 262, 74, "thin");
  const drum = el("g", {}, g);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    line(drum, 930 + Math.cos(a) * 74, 262 + Math.sin(a) * 74, 930 + Math.cos(a) * 90, 262 + Math.sin(a) * 90, "thin");
  }
  const held = Array.from({ length: 18 }, (_, i) => {
    const a = i * 2.4, r = 8 + Math.sqrt(i) * 13;
    return path(g, "M0 -6L6 5H-6Z", "drop", { transform: `translate(${930 + Math.cos(a) * r} ${262 + Math.sin(a) * r})` });
  });
  const count = text(g, 930, 386, "18 alerts", "lbl", { "text-anchor": "middle" });
  const capsule = rect(g, 906, 398, 48, 20, "capsule", { rx: 10 });
  // window clock
  circle(g, 1056, 150, 28, "ln fill");
  const hand = line(g, 1056, 150, 1056, 128, "ln");
  text(g, 1056, 198, "30 s window", "small", { "text-anchor": "middle" });
  numeral(g, "14", 862, 320, 806, 372);
  return (u, t) => {
    spin(drum, t * 40, 930, 262);
    const n = Math.round(ramp(u, 0, 0.7) * 18);
    const done = u > 0.74;
    held.forEach((h, i) => (h.style.opacity = !done && i < n ? 1 : 0));
    count.textContent = done ? "1 incident" : n === 0 ? "window open" : `${n} alert${n === 1 ? "" : "s"}`;
    capsule.style.opacity = done ? 1 : 0;
    spin(hand, ramp(u, 0, 0.74) * 360, 1056, 150);
  };
});

/* 16: diagnosis */
stage("diagnose", [1140, 40, 430, 440], (g) => {
  text(g, 1340, 84, "Diagnose", "title", { "text-anchor": "middle" });
  rect(g, 1170, 196, 340, 150, "ln fill");
  rect(g, 1170, 324, 340, 22, "hatched");
  const names = [["restart", "pod"], ["scale", "service"], ["roll", "back"]];
  const cards = names.map(([one, two], i) => {
    const c = el("g", {}, g);
    const x = 1184 + i * 108;
    rect(c, x, 218, 96, 112, "ln fill");
    text(c, x + 48, 242, one, "small", { "text-anchor": "middle" });
    text(c, x + 48, 261, two, "small", { "text-anchor": "middle" });
    for (let k = 0; k < 3; k++) line(c, x + 16, 282 + k * 14, x + 80 - (k % 2) * 18, 282 + k * 14, "thin");
    return c;
  });
  line(g, 1170, 124, 1510, 124); line(g, 1170, 118, 1170, 196, "thin"); line(g, 1510, 118, 1510, 196, "thin");
  const lens = el("g", {}, g);
  line(lens, 1232, 124, 1232, 140);
  circle(lens, 1232, 162, 22, "lens");
  line(lens, 1248, 177, 1260, 190, "handle");
  path(g, "M1340 346V422", "thin dash");
  text(g, 1352, 380, "rules propose,", "small");
  text(g, 1352, 399, "embeddings rank", "small");
  numeral(g, "16", 1510, 220, 1542, 168);
  return (u) => {
    const sweep = ramp(u, 0.08, 0.6);
    const x = u < 0.68 ? ease(sweep) * 216 : (1 - ease(ramp(u, 0.68, 0.82))) * 216;
    lens.setAttribute("transform", `translate(${x.toFixed(1)} 0)`);
    const lift = ease(ramp(u, 0.7, 0.86)) * 14;
    cards[0].setAttribute("transform", `translate(0 ${-lift})`);
    cards[0].classList.toggle("chosen", u > 0.72);
  };
});

/* 18: the checks before anyone is asked */
stage("checks", [1100, 540, 470, 475], (g) => {
  text(g, 1330, 584, "Checks", "title", { "text-anchor": "middle" });
  const names = ["enabled", "reversible", "permitted", "safe", "rehearsed"];
  const bars = names.map((n, i) => {
    const x = 1478 - i * 82;
    rect(g, x - 4, 722, 8, 50, "hatched");
    line(g, x - 16, 722, x + 16, 722);
    const bar = el("g", {}, g);
    line(bar, x, 772, x, 846, "thin");
    rect(bar, x - 9, 846, 18, 80, i === 4 ? "ln fill optional" : "ln fill");
    for (let k = 0; k < 4; k++) line(bar, x - 9, 868 + k * 18, x + 9, 854 + k * 18, "thin");
    const lamp = circle(g, x, 700, 11, "lamp");
    text(g, x, 668 - (i % 2) * 22, n, "small", { "text-anchor": "middle" });
    return { bar, lamp };
  });
  text(g, 1128, 990, "rehearsal is optional", "small", { "text-anchor": "start" });
  numeral(g, "18", 1484, 912, 1500, 962);
  return (u) => {
    bars.forEach(({ bar, lamp }, i) => {
      const open = ease(ramp(u, 0.08 + i * 0.15, 0.2 + i * 0.15));
      bar.setAttribute("transform", `translate(0 ${(-open * 68).toFixed(1)})`);
      lamp.classList.toggle("on", open > 0.6);
    });
  };
});

/* 20: approval */
stage("approve", [845, 540, 270, 450], (g) => {
  text(g, 985, 584, "Approve", "title red", { "text-anchor": "middle" });
  const state = text(g, 985, 622, "waiting for a person", "lbl", { "text-anchor": "middle" });
  // frame: two guides above the belt and a pulley between them
  line(g, 984, 668, 984, 800, "thin"); line(g, 1016, 668, 1016, 800, "thin");
  line(g, 966, 668, 1034, 668);
  circle(g, 1000, 692, 13, "ln fill"); circle(g, 1000, 692, 3, "dot");
  const cord = line(g, 1000, 705, 1000, 844, "thin");
  const gate = el("g", {}, g);
  rect(gate, 988, 844, 24, 84, "gate");
  for (let k = 0; k < 4; k++) line(gate, 988, 868 + k * 18, 1012, 850 + k * 18, "gate-stripe");
  // the person's lever
  path(g, "M884 770h72v24h-72z", "ln fill");
  const lever = el("g", {}, g);
  line(lever, 920, 770, 920, 706, "handle");
  circle(lever, 920, 698, 13, "knob");
  path(g, "M920 794V812H966L988 692", "thin dash");
  text(g, 985, 968, "no answer: nothing runs", "small", { "text-anchor": "middle" });
  numeral(g, "20", 988, 898, 936, 862);
  return (u) => {
    const pull = ease(ramp(u, 0.55, 0.68)), lift = ease(ramp(u, 0.66, 0.84)) * 74;
    spin(lever, pull * 62 - 31, 920, 770);
    gate.setAttribute("transform", `translate(0 ${(-lift).toFixed(1)})`);
    cord.setAttribute("y2", (844 - lift).toFixed(1));
    state.textContent = u < 0.62 ? "waiting for a person" : "approved";
  };
});

/* 22: actuator */
stage("act", [560, 540, 300, 440], (g) => {
  text(g, 705, 584, "Act", "title", { "text-anchor": "middle" });
  const names = ["restart", "scale", "roll back", "to revision", "limits", "probe", "wait"];
  const turret = el("g", {}, g);
  circle(turret, 705, 704, 62, "ln fill");
  circle(turret, 705, 704, 18, "thin");
  names.forEach((_, i) => {
    const a = (i / 7) * Math.PI * 2 + Math.PI / 2;
    circle(turret, 705 + Math.cos(a) * 41, 704 + Math.sin(a) * 41, 10, i === 0 ? "ln chosen-hole" : "ln fill");
    line(turret, 705 + Math.cos(a) * 52, 704 + Math.sin(a) * 52, 705 + Math.cos(a) * 62, 704 + Math.sin(a) * 62, "thin");
  });
  const pick = text(g, 705, 624, "restart", "lbl", { "text-anchor": "middle" });
  text(g, 778, 790, "seven", "small"); text(g, 778, 808, "actions,", "small"); text(g, 778, 826, "no others", "small");
  const ram = el("g", {}, g);
  rect(ram, 698, 766, 14, 14, "ln fill"); path(ram, "M689 780h32l-6 9h-20z", "ln fill");
  const pod = el("g", {}, g);
  path(pod, "M705 798l30 17v34l-30 17-30-17v-34z", "ln fill");
  path(pod, "M675 815l30 17 30-17M705 832v34", "thin");
  const swirl = path(g, "M744 812a44 44 0 0 1 8 34", "ln", { "marker-end": "url(#arrow)" });
  text(g, 705, 886, "Kubernetes pod", "small", { "text-anchor": "middle" });
  numeral(g, "22", 750, 662, 790, 640);
  return (u) => {
    const turn = ease(ramp(u, 0.05, 0.42));
    spin(turret, 360 - turn * 360, 705, 704);
    pick.textContent = turn < 1 ? names[Math.floor(turn * 14) % 7] : "restart";
    const strike = u > 0.46 && u < 0.6 ? Math.sin(ramp(u, 0.46, 0.6) * Math.PI) : 0;
    ram.setAttribute("transform", `translate(0 ${strike * 10})`);
    spin(pod, ease(ramp(u, 0.52, 0.9)) * 360, 705, 832);
    swirl.style.opacity = u > 0.5 && u < 0.92 ? 1 : 0;
  };
});

/* 24: verification */
stage("verify", [320, 540, 250, 440], (g) => {
  text(g, 445, 584, "Verify", "title", { "text-anchor": "middle" });
  circle(g, 445, 752, 90, "ln fill"); circle(g, 445, 752, 78, "thin");
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (0.85 + (i / 10) * 1.3);
    line(g, 445 + Math.cos(a) * 78, 752 + Math.sin(a) * 78, 445 + Math.cos(a) * (i % 5 ? 70 : 62), 752 + Math.sin(a) * (i % 5 ? 70 : 62), "thin");
  }
  path(g, "M486 689A75 75 0 0 1 519 740", "danger-arc");
  text(g, 445, 790, "the metrics", "small", { "text-anchor": "middle" });
  text(g, 445, 808, "that fired", "small", { "text-anchor": "middle" });
  const needle = el("g", {}, g);
  path(needle, "M441 752L445 686L449 752Z", "needle");
  circle(g, 445, 752, 8, "dot");
  line(g, 445, 842, 445, 905, "ln");
  const verdict = text(g, 445, 640, "measuring", "lbl", { "text-anchor": "middle" });
  const back = path(g, "M522 704C558 668 606 668 640 694", "rollback", { "marker-end": "url(#arrow)" });
  text(g, 580, 652, "roll back", "small", { "text-anchor": "middle" });
  numeral(g, "24", 382, 690, 340, 652);
  return (u, t) => {
    const fall = ease(ramp(u, 0.15, 0.7));
    const wobble = Math.sin(t * 9) * (1 - fall) * 4;
    spin(needle, 62 - fall * 122 + wobble, 445, 752);
    verdict.textContent = u < 0.72 ? "measuring" : "healthy";
    back.classList.toggle("armed", u < 0.5);
  };
});

/* 26: the ledger and the governor */
stage("record", [20, 540, 300, 440], (g) => {
  text(g, 170, 584, "Record", "title", { "text-anchor": "middle" });
  // tape printer
  rect(g, 50, 800, 120, 78, "ln fill"); rect(g, 50, 860, 120, 18, "hatched");
  circle(g, 80, 830, 18); circle(g, 140, 830, 18);
  const tape = rect(g, 72, 700, 76, 100, "ln fill");
  const rows = ["diagnose", "approve", "execute", "healthy"].map((r, i) => text(g, 110, 722 + i * 22, r, "small", { "text-anchor": "middle" }));
  line(g, 110, 878, 110, 905);
  text(g, 110, 962, "audit log", "small", { "text-anchor": "middle" });
  // flyball governor: how much the machine may do on its own
  line(g, 240, 700, 240, 878, "ln");
  rect(g, 214, 878, 52, 18, "ln fill");
  const left = line(g, 240, 716, 214, 770), right = line(g, 240, 716, 266, 770);
  const ballL = circle(g, 214, 770, 14, "ln fill"), ballR = circle(g, 266, 770, 14, "ln fill");
  const collar = rect(g, 230, 790, 20, 14, "ln fill");
  const linkL = line(g, 224, 750, 238, 796, "thin"), linkR = line(g, 256, 750, 242, 796, "thin");
  const pips = [0, 1, 2].map((i) => circle(g, 220 + i * 20, 668, 7, "pip"));
  text(g, 240, 650, "3 clean runs", "small", { "text-anchor": "middle" });
  const mode = text(g, 240, 936, "asks first", "lbl", { "text-anchor": "middle" });
  numeral(g, "26", 60, 806, 34, 760);
  return (u, t) => {
    rows.forEach((r, i) => (r.style.opacity = u > 0.08 + i * 0.12 ? 1 : 0));
    const earned = Math.min(3, Math.floor(ramp(u, 0.45, 0.85) * 3.99));
    pips.forEach((p, i) => p.classList.toggle("on", i < earned));
    mode.textContent = earned === 3 ? "may act alone" : "asks first";
    const open = 14 + earned * 10;
    const wob = Math.cos(t * 6);
    const dx = open * (0.55 + 0.45 * Math.abs(wob)) + 8;
    const y = 776 - open * 0.7;
    [[left, ballL, linkL, -1], [right, ballR, linkR, 1]].forEach(([arm, ball, link, s]) => {
      const x = 240 + s * dx;
      arm.setAttribute("x2", x); arm.setAttribute("y2", y);
      ball.setAttribute("cx", x); ball.setAttribute("cy", y);
      link.setAttribute("x1", 240 + s * dx * 0.6); link.setAttribute("y1", 716 + (y - 716) * 0.6);
      link.setAttribute("y2", y + 28); link.setAttribute("x2", 240 + s * 2);
    });
    collar.setAttribute("y", y + 22);
  };
});

/* The incident travelling the conveyor. */
const packet = el("g", { class: "packet" }, svg);
rect(packet, -26, -11, 52, 22, "packet-body", { rx: 11 });
const packetText = text(packet, 0, 4, "sit-1", "packet-text", { "text-anchor": "middle" });
const total = routeBase.getTotalLength();
function lengthAt(x, y) {
  let best = 0, bestD = Infinity;
  for (let s = 0; s <= total; s += 3) {
    const p = routeBase.getPointAtLength(s);
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}
/* Where the incident is at the start and end of each stage. */
const legs = [[180, 430, 330, 430], [330, 430, 760, 430], [930, 430, 1120, 430], [1130, 430, 1530, 640],
  [1530, 905, 1075, 905], [1075, 905, 870, 905], [870, 905, 560, 905], [560, 905, 330, 905], [330, 905, 190, 905]]
  .map(([a, b, c, d]) => [lengthAt(a, b), lengthAt(c, d)]);

function movePacket(index, u) {
  const [from, to] = legs[index];
  let k = ease(ramp(u, 0.1, 0.9));
  if (index === 4) k = ramp(u, 0.05, 0.95);               // passes the checks one by one
  if (index === 5) k = u < 0.82 ? 0.18 * ease(ramp(u, 0, 0.2)) : 0.18 + 0.82 * ease(ramp(u, 0.82, 1)); // waits at the gate
  const p = routeBase.getPointAtLength(from + (to - from) * k);
  packet.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
  packet.style.opacity = index === 0 || index === 1 || (index === 2 && u < 0.74) ? 0 : 1;
  packetText.textContent = "incident";
}

/* --- clock and camera ----------------------------------------------------- */
const SECONDS = 4.2;
const WHOLE = [0, 30, 1590, 1000];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let focus = -1;           // -1: the whole machine, running a full cycle
let paused = reduced.matches;
let time = 0, stageClock = 0, last = null;

function frame(now) {
  const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!paused) { time += dt; stageClock += dt; }
  render();
  requestAnimationFrame(frame);
}

function render() {
  const cycle = (time / SECONDS) % stages.length;
  const active = focus >= 0 ? focus : Math.floor(cycle);
  const u = focus >= 0 ? (reduced.matches && paused ? 0.92 : (stageClock / SECONDS) % 1) : cycle % 1;
  stages.forEach((s, i) => {
    const local = i === active ? u : focus >= 0 ? 0.92 : i < active ? 0.95 : 0;
    s.update(local, time);
  });
  movePacket(active, u);
  flow.style.strokeDashoffset = (-time * 46).toFixed(1);
}

let view = [...WHOLE], tween = null;
function aim(box) {
  const from = [...view], start = performance.now(), ms = reduced.matches ? 0 : 900;
  cancelAnimationFrame(tween);
  const step = (now) => {
    const k = ms ? ease(clamp((now - start) / ms)) : 1;
    view = from.map((v, i) => v + (box[i] - v) * k);
    svg.setAttribute("viewBox", view.map((v) => v.toFixed(1)).join(" "));
    if (k < 1) tween = requestAnimationFrame(step);
  };
  tween = requestAnimationFrame(step);
}

export function show(index) {
  if (index === focus) return;
  focus = index;
  stageClock = 0;
  aim(index < 0 ? WHOLE : stages[index].box);
  stages.forEach((s, i) => s.g.classList.toggle("dim", index >= 0 && i !== index));
}

export function setPaused(value) { paused = value; }
export const isPaused = () => paused;
svg.setAttribute("viewBox", WHOLE.join(" "));
render();
requestAnimationFrame(frame);
