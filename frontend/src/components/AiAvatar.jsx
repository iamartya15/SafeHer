import { useEffect, useState } from 'react';

/**
 * The SafeHer AI assistant's face: a friendly illustrated character.
 * A male character is shown to male users and a female character to
 * everyone else (female is the default: SafeHer is a women's safety
 * app, and guests have no gender on file). The choice follows the
 * signed-in user's profile gender, set in Profile settings.
 *
 * With `alive`, the face feels alive: it gently bobs and breathes,
 * and blinks every few seconds by crossfading to a matching
 * eyes-closed portrait. Used on the floating toggle, the chat panel
 * header and the AI page hero; small message avatars stay static.
 * `bare` drops the gradient ring (for the floating button, which
 * already has its own ring and clips the image itself).
 */
const AiAvatar = ({ gender, size = 40, typing = false, alive = false, bare = false }) => {
  const base = gender === 'male' ? '/images/ai-avatar-male' : '/images/ai-avatar-female';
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
    <span className={`relative block w-full h-full rounded-full overflow-hidden ${alive ? 'ai-avatar-bob' : ''}`}>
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
      <span className="block shrink-0" style={{ width: size, height: size }} aria-hidden="true">
        {face}
      </span>
    );
  }

  return (
    <span
      className={`relative inline-flex shrink-0 rounded-full p-[2px] bg-gradient-to-br from-fuchsia-500 to-violet-600 ${typing ? 'animate-pulse' : ''}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {face}
    </span>
  );
};

export default AiAvatar;
