import { Suspense, useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import Shield from "./Shield";

/** Keep the whole product in frame on narrow screens by dollying back. */
function CameraRig() {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / size.height;
    const z = aspect < 0.75 ? 9.2 : aspect < 1.1 ? 8.1 : 7.4;
    camera.position.set(0, 0.35, z);
    camera.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

export default function Scene({ reduced }: { reduced: boolean }) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0.35, 7.4], fov: 38 }}
      gl={{ antialias: true, alpha: true }}
      shadows
      frameloop={reduced ? "demand" : "always"}
    >
      <CameraRig />
      {/* soft studio key light, nearly overhead so the shadow pools
          directly under the shield instead of raking off to one side */}
      <directionalLight
        position={[0.5, 8, 2.5]}
        intensity={1.6}
        color="#f5eeff"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
      />
      {/* gentle fill */}
      <directionalLight position={[-5, 2, 3]} intensity={0.35} color="#8b7bb8" />
      {/* fuchsia rim from behind */}
      <pointLight position={[-5, 2.5, -4.5]} intensity={16} color="#d946ef" />
      {/* low violet counter-glow */}
      <pointLight position={[5, -2, -3]} intensity={8} color="#7c3aed" />
      <ambientLight intensity={0.35} />

      <Suspense fallback={null}>
        <Shield reduced={reduced} />
      </Suspense>

      {/* soft shadow catcher on the studio floor */}
      <mesh position={[0, -1.95, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[24, 24]} />
        <shadowMaterial opacity={0.32} />
      </mesh>
    </Canvas>
  );
}
