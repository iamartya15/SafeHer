/**
 * Plain SVG stand-in for the shield, shown when WebGL is unavailable.
 * Same violet + fuchsia language as the 3D model.
 */
export default function FallbackArt() {
  return (
    <div className="stage-fallback" role="img" aria-label="SafeHer shield">
      <svg viewBox="0 0 320 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        {/* shield body */}
        <path
          d="M160 22 L262 56 V150 C262 214 218 254 160 278 C102 254 58 214 58 150 V56 Z"
          fill="#7c3aed"
        />
        <path
          d="M160 40 L244 68 V148 C244 202 208 236 160 256 C112 236 76 202 76 148 V68 Z"
          fill="#8b46f0"
          opacity="0.55"
        />
        {/* check mark */}
        <path
          d="M112 152 L146 186 L212 112"
          stroke="#d946ef"
          strokeWidth="17"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* glowing base ring */}
        <ellipse cx="160" cy="288" rx="104" ry="8" stroke="#d946ef" strokeWidth="3" opacity="0.8" />
        {/* floor shadow */}
        <ellipse cx="160" cy="290" rx="110" ry="6" fill="#f7f3ff" opacity="0.07" />
      </svg>
    </div>
  );
}
