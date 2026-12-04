import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig, motion } from "motion/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import FallbackArt from "./components/FallbackArt";
import { labelPoints, scrollState, type LabelKey } from "./scrollState";

gsap.registerPlugin(ScrollTrigger);

const Scene = lazy(() => import("./components/Scene"));

function detectWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(window.WebGLRenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl")));
  } catch {
    return false;
  }
}

/* ---------------------------------------------------------------- */

const LABELS: { id: LabelKey; title: string; sub: string; dy: number }[] = [
  { id: "sos", title: "SOS Alerts", sub: "One hold sends her location", dy: -42 },
  { id: "location", title: "Live Location", sub: "Shared with her guardians", dy: 0 },
  { id: "guardians", title: "Guardian Network", sub: "Trusted people, always close", dy: 42 },
];

/** DOM chips that follow the exploded parts, fed by the 3D loop. */
function LabelsOverlay() {
  const refs = useRef<Record<string, HTMLDivElement | null>>({});
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      for (const { id, dy } of LABELS) {
        const el = refs.current[id];
        const pt = labelPoints[id];
        if (el) {
          el.style.left = `${pt.x}%`;
          el.style.top = `${pt.y}%`;
          el.style.transform = `translateY(${dy}px)`;
          el.style.opacity = pt.visible ? "1" : "0";
          /* anchors on the right half grow their chip leftwards so the
             chip never runs off the edge of the stage */
          el.classList.toggle("flip", pt.x > 52);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="labels" aria-hidden="true">
      {LABELS.map(({ id, title, sub }) => (
        <div
          key={id}
          className="label-anchor"
          ref={(el) => {
            refs.current[id] = el;
          }}
        >
          <span className="label-dot" />
          <span className="label-chip">
            {title}
            <small>{sub}</small>
          </span>
        </div>
      ))}
    </div>
  );
}

function ProgressBar() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      if (ref.current) {
        ref.current.style.transform = `scaleX(${scrollState.progress})`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <div className="progress" ref={ref} aria-hidden="true" />;
}

/* ---------------------------------------------------------------- */

const fadeUp = {
  initial: { opacity: 0, y: 26 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { amount: 0.45 },
  transition: { duration: 0.7, ease: "easeOut" as const },
};

const APP_URL = "https://safeher.live";

export default function App() {
  const [webgl] = useState(detectWebGL);
  const reduced = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  /* One scrubbed tween drives the whole story: 0 hero -> 1 finale. */
  useEffect(() => {
    if (reduced || !webgl) return;
    const tween = gsap.to(scrollState, {
      progress: 1,
      ease: "none",
      scrollTrigger: {
        trigger: "#story",
        start: "top top",
        end: "bottom bottom",
        scrub: 1,
      },
    });
    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
      scrollState.progress = 0;
    };
  }, [reduced, webgl]);

  return (
    <MotionConfig reducedMotion="user">
      <ProgressBar />
      <header className="topbar">
        <div className="wordmark">
          SAFEHER<span>.</span>
        </div>
        <div className="topbar-note">India Women&apos;s Safety Platform</div>
      </header>

      {/* fixed 3D stage behind the story */}
      <div className="stage" aria-hidden="true">
        {webgl ? (
          <Suspense fallback={<FallbackArt />}>
            <Scene reduced={reduced} />
          </Suspense>
        ) : (
          <FallbackArt />
        )}
        <LabelsOverlay />
      </div>

      <main className="story" id="story">
        {/* 0% — hero */}
        <section className="chapter">
          <motion.div className="chapter-inner" {...fadeUp}>
            <p className="eyebrow">SafeHer · India Women&apos;s Safety Platform</p>
            <h1>Safety that stays with her.</h1>
            <p className="lede">
              SOS alerts, a live safety map and journey sharing, in one calm place.
            </p>
            <a className="btn" href={APP_URL} target="_blank" rel="noreferrer">
              Open SafeHer
            </a>
            <p className="scroll-hint">Scroll to explore</p>
          </motion.div>
        </section>

        {/* 25% — SOS */}
        <section className="chapter right">
          <motion.div className="chapter-inner" {...fadeUp}>
            <p className="eyebrow">01 — SOS</p>
            <h2>SOS in one hold.</h2>
            <p className="body-copy">
              She presses and holds one button. Her live location goes straight to her trusted
              guardians, so the people who can help know exactly where she is.
            </p>
          </motion.div>
        </section>

        {/* 50% — exploded view (labels ride on the model itself) */}
        <section className="chapter">
          <motion.div className="chapter-inner" {...fadeUp}>
            <p className="eyebrow">02 — Inside</p>
            <h2>Every layer, working together.</h2>
          </motion.div>
        </section>

        {/* 75% — journey share */}
        <section className="chapter">
          <motion.div className="chapter-inner" {...fadeUp}>
            <p className="eyebrow">03 — Journey Share</p>
            <h2>Journeys, watched over.</h2>
            <p className="body-copy">
              She shares her journey with a guardian and sets a check-in timer. If the check-in
              is missed, the alarm is raised on its own.
            </p>
          </motion.div>
        </section>

        {/* 100% — finale */}
        <section className="chapter center-bottom" id="finale">
          <motion.div className="chapter-inner" {...fadeUp}>
            <p className="eyebrow">SafeHer</p>
            <h2>Help is always one step away.</h2>
            <p className="lede">
              A safety map, safe places near her, a fake call to leave a bad moment, and a guest
              SOS that needs no sign-up.
            </p>
            <a className="btn" href={APP_URL} target="_blank" rel="noreferrer">
              Open SafeHer
            </a>
            <p className="footer">SafeHer — made in India for India&apos;s women.</p>
          </motion.div>
        </section>
      </main>
    </MotionConfig>
  );
}
