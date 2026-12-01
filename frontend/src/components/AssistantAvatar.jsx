import { useId } from 'react';

/**
 * The AI Assistant's living avatar (Round-3) — an ORIGINAL
 * hand-built SVG character (a round gradient orb-face with an
 * antenna and ears), not modelled on any existing product's
 * artwork. It is state-driven, wired to the real chat state:
 *
 *   idle      — gentle float + sway, slow blink, soft glow ring.
 *   listening — the user is typing: the avatar leans in, ears and
 *               antenna perk, the ring pulses — "I am listening".
 *   typing    — the assistant is generating: quick little nods,
 *               like someone writing.
 *   answered  — one brief happy bounce when a reply lands, then
 *               the parent drops it back to idle/listening.
 *
 * All motion is CSS transform/opacity and stops entirely under
 * prefers-reduced-motion (see index.css).
 */
const AssistantAvatar = ({ size = 48, state = 'idle', ring = true }) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const gradId = `avatarGrad-${uid}`;
  return (
    <div
      className={`avatar-wrap avatar-state-${state}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {ring && <span className="avatar-ring" />}
      <svg viewBox="0 0 100 100" className="avatar-svg" focusable="false">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E879F9" />
            <stop offset="55%" stopColor="#C026D3" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
        </defs>
        {/* antenna */}
        <g className="avatar-antenna">
          <line x1="50" y1="18" x2="50" y2="8" stroke="#A78BFA" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="50" cy="7" r="4" fill="#FB7185" />
        </g>
        {/* ears */}
        <circle className="avatar-ear" cx="13" cy="55" r="7" fill="#C026D3" />
        <circle className="avatar-ear" cx="87" cy="55" r="7" fill="#7C3AED" />
        {/* face */}
        <circle cx="50" cy="54" r="34" fill={`url(#${gradId})`} />
        {/* cheeks */}
        <ellipse cx="34" cy="63" rx="5.5" ry="3.4" fill="#FDA4AF" opacity="0.65" />
        <ellipse cx="66" cy="63" rx="5.5" ry="3.4" fill="#FDA4AF" opacity="0.65" />
        {/* eyes (blink via CSS) */}
        <g className="avatar-eyes">
          <ellipse cx="39" cy="50" rx="4" ry="5.6" fill="#2A1450" />
          <ellipse cx="61" cy="50" rx="4" ry="5.6" fill="#2A1450" />
          <circle cx="40.4" cy="47.8" r="1.3" fill="#FFFFFF" opacity="0.9" />
          <circle cx="62.4" cy="47.8" r="1.3" fill="#FFFFFF" opacity="0.9" />
        </g>
        {/* smile */}
        <path d="M41 65 Q50 72 59 65" fill="none" stroke="#2A1450" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    </div>
  );
};

export default AssistantAvatar;
