import { useEffect, useState } from 'react';

/**
 * The SafeHer AI agent's face: a cute 3D robot mascot with antenna
 * ears tipped with glowing lights and a glowing heart on its forehead.
 * The same mascot is shown to everyone (the `gender` prop is accepted
 * for compatibility and no longer changes the face).
 *
 * With `alive`, the mascot feels alive: it gently bobs and breathes,
 * sways side to side, its lights pulse with a soft glow, and it blinks
 * every few seconds by crossfading to a frame-matched eyes-closed
 * portrait. Used on the floating toggle, the chat panel header and the
 * AI page hero; small message avatars stay static.
 * `bare` drops the gradient ring (for the floating button, which
 * already has its own ring and clips the image itself).
 */
const AiAvatar = ({ gender, size = 40, typing = false, alive = false, bare = false }) => {
  const base = '/images/ai-avatar-agent';
  const [blink, setBlink] = useState(false);

  useEffect(() => {
    if (!alive) return undefined;
    let cancelled = false;
    let openTimer;
    let shutTimer;
    const loop = () => {
      openTimer = setTimeout(() => {
        if (cancelled) return;
        setBlink(true);
        shutTimer = setTimeout(() => {
          if (cancelled) return;
          setBlink(false);
          loop();
        }, 180);
      }, 2100 + Math.random() * 2600);
    };
    loop();
    return () => {
      cancelled = true;
      clearTimeout(openTimer);
      clearTimeout(shutTimer);
    };
  }, [alive]);

  const face = (
    <span className={`relative block w-full h-full rounded-full overflow-hidden ${alive ? 'ai-avatar-bob ai-avatar-glow' : ''}`}>
      <img
        src={`${base}.jpg`}
        alt=""
        className="absolute inset-0 w-full h-full object-cover"
        loading="lazy"
      />
      {alive && (
        <img
          src={`${base}-closed.jpg`}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover"
          style={{ opacity: blink ? 1 : 0, transition: 'opacity 90ms ease-in-out' }}
          loading="lazy"
        />
      )}
    </span>
  );

  if (bare) {
    return (
      <span className={`block shrink-0 ${alive ? 'ai-avatar-sway' : ''}`} style={{ width: size, height: size }} aria-hidden="true">
        {face}
      </span>
    );
  }

  return (
    <span
      className={`relative inline-flex shrink-0 rounded-full p-[2px] bg-gradient-to-br from-fuchsia-500 to-violet-600 ${typing ? 'animate-pulse' : ''} ${alive ? 'ai-avatar-sway' : ''}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {face}
    </span>
  );
};

export default AiAvatar;
