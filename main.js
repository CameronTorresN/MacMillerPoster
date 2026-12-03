import { gsap } from "gsap";

const poster = document.getElementById("poster");
const tilt = document.getElementById("tilt");
const face = document.getElementById("face");
const star = document.getElementById("star");
const stipple = document.getElementById("stipple");
const hint = document.getElementById("hint");
const assetError = document.getElementById("assetError");

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = window.matchMedia("(hover: none)").matches;

// Add ?align to the URL to line up the stipple / star by keyboard
const ALIGN = new URLSearchParams(location.search).has("align");

// ---------- Settings ----------
const PARALLAX = 0.045; // max travel as a fraction of poster width, at depth 1
const TILT_DEG = 7;     // max 3D tilt of the whole poster
const EASE = { duration: 0.9, ease: "power3.out" };

// ---------- Missing-asset check ----------
// Lists any image that failed to load so a wrong file name is obvious.
const missing = new Set();
function reportMissing(img) {
  missing.add(img.getAttribute("src"));
  assetError.hidden = false;
  assetError.innerHTML =
    "Couldn't load:<br>" + [...missing].map((s) => "• " + s).join("<br>") +
    "<br>Check the file name and folder.";
  console.warn("[poster] Missing asset:", img.getAttribute("src"));
}
poster.querySelectorAll("img").forEach((img) => {
  if (img.complete && img.naturalWidth === 0) reportMissing(img);
  img.addEventListener("error", () => reportMissing(img));
});

// ---------- Parallax setup ----------
// Only direct layers of the poster get parallax. Children of .face ride
// along with the face so they stay registered to the dithering.
const movers = [...poster.querySelectorAll(":scope > [data-depth]")]
  .map((el) => ({
    depth: parseFloat(el.dataset.depth) || 0,
    x: gsap.quickTo(el, "x", EASE),
    y: gsap.quickTo(el, "y", EASE),
  }))
  .filter((m) => m.depth > 0);

const tiltX = gsap.quickTo(tilt, "rotationX", { duration: 1.2, ease: "power3.out" });
const tiltY = gsap.quickTo(tilt, "rotationY", { duration: 1.2, ease: "power3.out" });

let range = poster.offsetWidth * PARALLAX;
window.addEventListener("resize", () => {
  range = poster.offsetWidth * PARALLAX;
});

// nx / ny are in -1 … 1
function applyParallax(nx, ny) {
  if (reduceMotion || ALIGN) return;
  movers.forEach((m) => {
    m.x(nx * range * m.depth);
    m.y(ny * range * m.depth);
  });
  tiltY(nx * TILT_DEG);
  tiltX(-ny * TILT_DEG);
}

// ---------- Mouse ----------
window.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch") return;
  const nx = (e.clientX / window.innerWidth - 0.5) * 2;
  const ny = (e.clientY / window.innerHeight - 0.5) * 2;
  applyParallax(nx, ny);
});

document.addEventListener("pointerleave", () => applyParallax(0, 0));

// ---------- Gyro ----------
function onOrientation(e) {
  if (e.gamma == null || e.beta == null) return;
  const nx = gsap.utils.clamp(-1, 1, e.gamma / 30);
  const ny = gsap.utils.clamp(-1, 1, (e.beta - 45) / 30);
  applyParallax(nx, ny);
}

function enableGyro() {
  if (typeof DeviceOrientationEvent === "undefined") return;
  if (typeof DeviceOrientationEvent.requestPermission === "function") {
    // iOS needs a user gesture
    DeviceOrientationEvent.requestPermission()
      .then((state) => {
        if (state === "granted") window.addEventListener("deviceorientation", onOrientation);
      })
      .catch(() => {});
  } else {
    window.addEventListener("deviceorientation", onOrientation);
  }
}

if (isTouch && !reduceMotion && !ALIGN) {
  hint.textContent = "Tap to tilt · tap the face";
  window.addEventListener("pointerdown", enableGyro, { once: true });
}

// ---------- Face interactions ----------
let introDone = false;

face.addEventListener("pointerenter", () => {
  if (!introDone || isTouch || ALIGN) return;
  gsap.to(face, { scale: 1.03, rotation: -1.5, duration: 0.6, ease: "power3.out" });
  gsap.to(star, { scale: 1.12, rotation: 12, duration: 0.6, ease: "back.out(2)" });
  gsap.to(stipple, { autoAlpha: 0.55, duration: 0.5 });
});

face.addEventListener("pointerleave", () => {
  if (!introDone || isTouch || ALIGN) return;
  gsap.to(face, { scale: 1, rotation: 0, duration: 0.8, ease: "power3.out" });
  gsap.to(star, { scale: 1, rotation: 0, duration: 0.8, ease: "power3.out" });
  gsap.to(stipple, { autoAlpha: 1, duration: 0.6 });
});

face.addEventListener("click", () => {
  if (!introDone || ALIGN) return;
  gsap.timeline()
    .to(face, { scaleX: 1.08, scaleY: 0.94, duration: 0.12, ease: "power2.out" })
    .to(face, { scaleX: 1, scaleY: 1, duration: 0.9, ease: "elastic.out(1, 0.35)" });

  gsap.fromTo(
    star,
    { rotation: 0 },
    { rotation: 360, duration: 1.1, ease: "expo.out", overwrite: "auto" }
  );

  // re-prints top to bottom
  gsap.fromTo(
    stipple,
    { clipPath: "inset(0% 0% 100% 0%)" },
    { clipPath: "inset(0% 0% 0% 0%)", duration: 0.8, ease: "power4.inOut" }
  );
});

// ---------- Intro ----------
function intro() {
  if (reduceMotion || ALIGN) {
    gsap.fromTo(poster, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 });
    introDone = true;
    return;
  }

  gsap.timeline({
    defaults: { ease: "expo.out" },
    onComplete: () => (introDone = true),
  })
    .fromTo(poster, { autoAlpha: 0, scale: 0.94 }, { autoAlpha: 1, scale: 1, duration: 1.2 })
    .fromTo(".texture", { opacity: 0 }, { opacity: 1, duration: 1.6 }, 0.2)
    .from(".title", { yPercent: -110, autoAlpha: 0, duration: 1.1 }, 0.35)
    .from(".subtitle", { yPercent: 110, autoAlpha: 0, duration: 1.1 }, 0.45)
    .from(face, { scale: 0.55, rotation: -14, autoAlpha: 0, duration: 1.3, ease: "back.out(1.5)" }, 0.6)
    .fromTo(
      stipple,
      { clipPath: "inset(0% 0% 100% 0%)" },
      { clipPath: "inset(0% 0% 0% 0%)", duration: 1.2, ease: "power4.inOut" },
      1.1
    )
    .from(star, { scale: 0, rotation: -200, duration: 1.1, ease: "back.out(2)" }, 1.5)
    .from(hint, { autoAlpha: 0, y: 8, duration: 0.8 }, 2);
}

// Wait for all images so nothing pops in mid-animation
if (document.readyState === "complete") intro();
else window.addEventListener("load", intro);

// ---------- Align mode (?align) ----------
// 1 / 2      select stipple / star
// Arrows     move 0.1%   (Shift = 1%)
// [ / ]      width −/+ 0.1%   (Shift = 1%)
// G          ghost: show selected layer at 50%, no blend, to compare against the dithering
// C          copy the :root values to the clipboard
if (ALIGN) {
  hint.textContent = "Align mode · 1/2 select · arrows move · [ ] size · G ghost · C copy";

  const targets = {
    stipple: { el: stipple, prefix: "stip" },
    star: { el: star, prefix: "star" },
  };

  const root = getComputedStyle(document.documentElement);
  const read = (name) => parseFloat(root.getPropertyValue(name)) || 0;

  const vals = {};
  for (const [name, t] of Object.entries(targets)) {
    vals[name] = {
      top: read(`--${t.prefix}-top`),
      left: read(`--${t.prefix}-left`),
      w: read(`--${t.prefix}-w`),
    };
  }

  let current = "stipple";
  let ghost = false;

  const panel = document.createElement("pre");
  Object.assign(panel.style, {
    position: "fixed",
    top: "16px",
    right: "16px",
    margin: "0",
    padding: "12px 14px",
    background: "rgba(20,20,20,0.92)",
    color: "#9effa0",
    font: "12px/1.6 ui-monospace, Menlo, monospace",
    borderRadius: "6px",
    zIndex: "200",
    pointerEvents: "none",
    whiteSpace: "pre",
  });
  document.body.appendChild(panel);

  const fmt = (n) => n.toFixed(1) + "%";

  function cssBlock() {
    return Object.entries(targets)
      .map(([name, t]) => {
        const v = vals[name];
        return (
          `  --${t.prefix}-top: ${fmt(v.top)};\n` +
          `  --${t.prefix}-left: ${fmt(v.left)};\n` +
          `  --${t.prefix}-w: ${fmt(v.w)};`
        );
      })
      .join("\n\n");
  }

  function render() {
    for (const [name, t] of Object.entries(targets)) {
      const v = vals[name];
      face.style.setProperty(`--${t.prefix}-top`, fmt(v.top));
      face.style.setProperty(`--${t.prefix}-left`, fmt(v.left));
      face.style.setProperty(`--${t.prefix}-w`, fmt(v.w));

      const isGhost = ghost && name === current;
      t.el.style.opacity = isGhost ? "0.5" : "";
      t.el.style.mixBlendMode = isGhost ? "normal" : "";
      t.el.style.outline = name === current ? "1px dashed #ff00ff" : "";
    }
    panel.textContent =
      `ALIGN — editing: ${current}${ghost ? " (ghost)" : ""}\n\n` + cssBlock();
  }

  window.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? 1 : 0.1;
    const v = vals[current];
    let handled = true;

    switch (e.key) {
      case "1": current = "stipple"; break;
      case "2": current = "star"; break;
      case "ArrowUp": v.top -= step; break;
      case "ArrowDown": v.top += step; break;
      case "ArrowLeft": v.left -= step; break;
      case "ArrowRight": v.left += step; break;
      case "[": case "{": v.w -= step; break;
      case "]": case "}": v.w += step; break;
      case "g": case "G": ghost = !ghost; break;
      case "c": case "C":
        navigator.clipboard?.writeText(cssBlock()).catch(() => {});
        console.log(":root values:\n" + cssBlock());
        break;
      default: handled = false;
    }

    if (handled) {
      e.preventDefault();
      render();
    }
  });

  render();
}