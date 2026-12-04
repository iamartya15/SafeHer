import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { labelPoints, scrollState, type LabelKey } from "../scrollState";

/* ------------------------------------------------------------------ */
/* Keyframe helpers                                                    */
/* ------------------------------------------------------------------ */

function key(p: number, pts: [number, number][]): number {
  if (p <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (p <= pts[i][0]) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return y0 + ((y1 - y0) * (p - x0)) / (x1 - x0);
    }
  }
  return pts[pts.length - 1][1];
}

function sstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/* Base position + explosion offset per part. The shield faces +Z, so
   its layers separate along Z; the base ring drops away below it. */
const PARTS: Record<string, { base: [number, number, number]; off: [number, number, number] }> = {
  shell: { base: [0, 0, 0], off: [0, 0, 0.8] },
  check: { base: [0, 0.05, 0.2], off: [0, 0.05, 1.95] },
  core: { base: [0, 0, 0], off: [0, 0, -0.85] },
  ring: { base: [0, -1.6, 0], off: [0, -0.55, 0] },
};

/* ------------------------------------------------------------------ */
/* The shield rig, driven by scrollState.progress                      */
/* ------------------------------------------------------------------ */

export default function Shield({ reduced }: { reduced: boolean }) {
  const rig = useRef<THREE.Group>(null!);
  const floatG = useRef<THREE.Group>(null!);
  const parts = useRef<Record<string, THREE.Group | null>>({});
  const anchors = useRef<Record<string, THREE.Group | null>>({});
  const { camera, size } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);

  /* Shield silhouette, extruded. Built from shapes only. */
  const shieldGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-1.1, 1.0);
    s.quadraticCurveTo(0, 1.38, 1.1, 1.0);
    s.bezierCurveTo(1.12, 0.15, 0.92, -0.62, 0, -1.35);
    s.bezierCurveTo(-0.92, -0.62, -1.12, 0.15, -1.1, 1.0);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.07,
      bevelSegments: 3,
      curveSegments: 32,
    });
    geo.translate(0, 0, -0.1);
    return geo;
  }, []);

  /* Check mark as a smooth tube through three points. */
  const checkGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.46, 0.06, 0),
      new THREE.Vector3(-0.16, -0.3, 0),
      new THREE.Vector3(0.52, 0.46, 0),
    ]);
    return new THREE.TubeGeometry(curve, 32, 0.095, 12, false);
  }, []);

  const registerPart =
    (name: string) =>
    (el: THREE.Group | null): void => {
      parts.current[name] = el;
    };
  const registerAnchor =
    (name: LabelKey) =>
    (el: THREE.Group | null): void => {
      anchors.current[name] = el;
    };

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const p = reduced ? 0 : scrollState.progress;
    const mobile = size.width < 768;
    const side = mobile ? 0 : 1;
    const baseScale = mobile ? 0.82 : 1;

    /* --- scroll-driven pose --- */
    const rotY = key(p, [
      [0, -0.6],
      [0.25, Math.PI / 2],
      /* exploded view: settle back toward the camera so the face (and the
         check floating in front of it) reads clearly, then keep turning */
      [0.5, 1.15],
      [0.75, Math.PI],
      [1, Math.PI * 2 - 0.6],
    ]);
    const rotX = key(p, [
      [0, 0.05],
      [0.5, 0.12],
      [1, 0.05],
    ]);
    const posX =
      key(p, [
        [0, 0.95],
        [0.25, -1.05],
        /* desktop: hold the exploded group right of the chapter headline
           (side is 0 on mobile, where the stage sits above the text) */
        [0.5, 0.7],
        [0.75, 0.95],
        [1, 0],
      ]) * side;
    const posY = key(p, [
      [0, -0.05],
      [0.5, 0.05],
      [1, -0.02],
    ]);
    const scl =
      key(p, [
        [0, 1.06],
        [0.25, 0.98],
        [0.5, 1],
        [1, 1.03],
      ]) * baseScale;

    const damp = reduced ? 1000 : 7;
    rig.current.rotation.y = THREE.MathUtils.damp(rig.current.rotation.y, rotY, damp, dt);
    rig.current.rotation.x = THREE.MathUtils.damp(rig.current.rotation.x, rotX, damp, dt);
    rig.current.position.x = THREE.MathUtils.damp(rig.current.position.x, posX, damp, dt);
    rig.current.position.y = THREE.MathUtils.damp(rig.current.position.y, posY, damp, dt);
    const cs = rig.current.scale.x;
    const ns = THREE.MathUtils.damp(cs, scl, damp, dt);
    rig.current.scale.setScalar(ns);

    /* --- explosion --- */
    const e = reduced ? 0 : sstep(0.4, 0.5, p) * (1 - sstep(0.62, 0.72, p));
    scrollState.explode = e;
    for (const name in PARTS) {
      const g = parts.current[name];
      if (!g) continue;
      const { base, off } = PARTS[name];
      g.position.set(base[0] + off[0] * e, base[1] + off[1] * e, base[2] + off[2] * e);
    }

    /* --- idle life: float, gentle sway, lean toward the mouse --- */
    if (!reduced) {
      floatG.current.position.y = Math.sin(t * 0.9) * 0.06;
      floatG.current.rotation.z = Math.sin(t * 0.6) * 0.02;
      floatG.current.rotation.y = THREE.MathUtils.damp(
        floatG.current.rotation.y,
        Math.sin(t * 0.25) * 0.12 + state.pointer.x * 0.3,
        4,
        dt,
      );
      floatG.current.rotation.x = THREE.MathUtils.damp(
        floatG.current.rotation.x,
        -state.pointer.y * 0.15,
        4,
        dt,
      );
    }

    /* --- project label anchors to screen space for the DOM overlay --- */
    const show = e > 0.5;
    (Object.keys(labelPoints) as LabelKey[]).forEach((name) => {
      const pt = labelPoints[name];
      const obj = anchors.current[name];
      if (!obj || !show) {
        pt.visible = false;
        return;
      }
      obj.getWorldPosition(v);
      v.project(camera);
      pt.x = (v.x * 0.5 + 0.5) * 100;
      pt.y = (-v.y * 0.5 + 0.5) * 100;
      pt.visible = v.z < 1;
    });
  });

  return (
    <group ref={rig} rotation={[0.05, -0.6, 0]}>
      <group ref={floatG}>
        {/* front shell: the extruded shield */}
        <group ref={registerPart("shell")}>
          <mesh geometry={shieldGeo} castShadow>
            <meshPhysicalMaterial
              color="#7c3aed"
              roughness={0.22}
              metalness={0.1}
              clearcoat={0.7}
              clearcoatRoughness={0.25}
            />
          </mesh>
          {/* quiet medallion on the back, seen in the 75% turn */}
          <mesh position={[0, 0.05, -0.175]} rotation={[0, Math.PI, 0]}>
            <circleGeometry args={[0.4, 32]} />
            <meshStandardMaterial color="#5b21b6" roughness={0.35} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.05, -0.17]}>
            <torusGeometry args={[0.4, 0.02, 10, 40]} />
            <meshStandardMaterial color="#4c1d95" roughness={0.4} metalness={0.3} />
          </mesh>
          <group ref={registerAnchor("sos")} position={[0.78, 0.78, 0.1]} />
        </group>

        {/* check mark on the face */}
        <group ref={registerPart("check")} position={[0, 0.05, 0.2]}>
          <mesh geometry={checkGeo}>
            <meshStandardMaterial
              color="#d946ef"
              emissive="#d946ef"
              emissiveIntensity={0.35}
              roughness={0.3}
              metalness={0.1}
            />
          </mesh>
          <mesh position={[-0.46, 0.06, 0]}>
            <sphereGeometry args={[0.095, 14, 12]} />
            <meshStandardMaterial
              color="#d946ef"
              emissive="#d946ef"
              emissiveIntensity={0.35}
              roughness={0.3}
              metalness={0.1}
            />
          </mesh>
          <mesh position={[0.52, 0.46, 0]}>
            <sphereGeometry args={[0.095, 14, 12]} />
            <meshStandardMaterial
              color="#d946ef"
              emissive="#d946ef"
              emissiveIntensity={0.35}
              roughness={0.3}
              metalness={0.1}
            />
          </mesh>
        </group>

        {/* soft inner core disc, inside the body */}
        <group ref={registerPart("core")}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.6, 0.6, 0.08, 40]} />
            <meshStandardMaterial
              color="#2a1650"
              emissive="#7c3aed"
              emissiveIntensity={0.55}
              roughness={0.4}
              metalness={0.1}
            />
          </mesh>
          <mesh>
            <torusGeometry args={[0.66, 0.018, 10, 48]} />
            <meshStandardMaterial
              color="#d946ef"
              emissive="#d946ef"
              emissiveIntensity={0.5}
              roughness={0.35}
              metalness={0.1}
            />
          </mesh>
          <group ref={registerAnchor("location")} position={[0.62, 0.1, 0]} />
        </group>

        {/* glowing base ring under the shield */}
        <group ref={registerPart("ring")} position={[0, -1.6, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.98, 0.035, 12, 64]} />
            <meshStandardMaterial
              color="#d946ef"
              emissive="#d946ef"
              emissiveIntensity={0.9}
              roughness={0.3}
              metalness={0.1}
            />
          </mesh>
          <group ref={registerAnchor("guardians")} position={[0.98, 0, 0]} />
        </group>
      </group>
    </group>
  );
}
