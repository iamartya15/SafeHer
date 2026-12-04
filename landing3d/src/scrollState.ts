/**
 * Mutable bridge between the DOM world (GSAP ScrollTrigger, label overlay)
 * and the WebGL world (React Three Fiber useFrame loop). Kept outside React
 * state so scroll updates never trigger re-renders.
 */
export const scrollState = {
  /** 0 at hero, 1 at finale. Driven by GSAP ScrollTrigger scrub. */
  progress: 0,
  /** 0 assembled, 1 fully exploded. Derived from progress inside useFrame. */
  explode: 0,
};

export type LabelKey = "sos" | "location" | "guardians";

export interface LabelPoint {
  /** Percent positions within the canvas stage. */
  x: number;
  y: number;
  visible: boolean;
}

export const labelPoints: Record<LabelKey, LabelPoint> = {
  sos: { x: 50, y: 50, visible: false },
  location: { x: 50, y: 50, visible: false },
  guardians: { x: 50, y: 50, visible: false },
};
