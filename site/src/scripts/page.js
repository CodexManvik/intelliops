import { show, setPaused, isPaused } from "./machine.js";

const steps = [...document.querySelectorAll(".step")];
const caption = document.getElementById("caption");
const rail = document.querySelector(".rail");
const motion = document.getElementById("motion");

const names = ["Whole machine", "Collect", "Detect", "Correlate", "Diagnose", "Checks", "Approve", "Act", "Verify", "Record"];
const captions = [
  "The whole machine, running one incident.",
  "Intake (10): pulled and pushed telemetry.",
  "Detector (12): a pen trace against its normal limit.",
  "Correlator (14): a window that fills, then yields one incident.",
  "Diagnosis (16): candidate runbooks under the lens.",
  "Checks (18): bars lift one after another.",
  "Approval gate (20): shut until the lever is pulled.",
  "Actuator (22): a turret with seven positions.",
  "Gauge (24): the reading must leave the marked band.",
  "Ledger and governor (26): the record, and how far it is trusted.",
];

const buttons = steps.map((step, i) => {
  const item = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  button.innerHTML = `<span>${names[i]}</span>`;
  button.addEventListener("click", () => step.scrollIntoView({ block: "start" }));
  item.appendChild(button);
  rail.appendChild(item);
  return button;
});

let current = null;
function activate(i) {
  if (i === current) return;
  current = i;
  show(Number(steps[i].dataset.stage));
  caption.innerHTML = `<i>Fig. ${i + 1}.</i> ${captions[i]}`;
  buttons.forEach((b, k) => (k === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
}

/* The step nearest the reading line decides what the camera looks at. Native
   scrolling is left alone. */
const narrow = matchMedia("(max-width: 900px)");
let queued = false;
function follow() {
  queued = false;
  const reading = innerHeight * (narrow.matches ? 0.78 : 0.5);
  let best = 0;
  steps.forEach((step, i) => {
    if (step.getBoundingClientRect().top <= reading) best = i;
  });
  activate(best);
}
const request = () => { if (!queued) { queued = true; requestAnimationFrame(follow); } };
addEventListener("scroll", request, { passive: true });
addEventListener("resize", request);

function label() { motion.textContent = isPaused() ? "Play motion" : "Pause motion"; }
motion.addEventListener("click", () => { setPaused(!isPaused()); label(); });
label();

follow();

/* Recordings play while on screen, unless motion is paused or unwanted. */
const clips = [...document.querySelectorAll("video[data-autoplay]")];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const onScreen = new Set();
const sync = () => clips.forEach((v) => {
  if (onScreen.has(v) && !still.matches && !isPaused()) v.play().catch(() => {});
  else v.pause();
});
const watch = new IntersectionObserver((entries) => {
  for (const e of entries) e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target);
  sync();
}, { threshold: 0.6 });
clips.forEach((v) => watch.observe(v));
for (const button of document.querySelectorAll(".enlarge")) {
  button.addEventListener("click", () => {
    const video = button.closest(".clip").querySelector("video");
    (video.requestFullscreen ?? video.webkitEnterFullscreen)?.call(video);
    video.play().catch(() => {});
  });
}
motion.addEventListener("click", sync);
