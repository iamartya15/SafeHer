import { useEffect, useRef, useState } from 'react';

/**
 * The SafeHer AI agent's face: the owner-supplied Krishna artwork
 * (/images/ai-avatar-agent.png — the portrait on its white halo
 * disc, with eyes, nose and lips added; the owner chose this
 * original-background version over cut-out versions). The same
 * face is shown to everyone (the `gender` prop is accepted for
 * compatibility and no longer changes the face). With `playing`,
 * the figure rocks around the hands so the flute sways while the
 * bansuri tune plays; `onTap` makes the figure tappable.
 *
 * With `alive`, the figure feels alive: it gently bobs, sways and
 * glows (the ai-avatar-bob / ai-avatar-sway / ai-avatar-glow
 * animations), it blinks every few seconds by crossfading to the
 * frame-matched eyes-closed portrait (ai-avatar-agent-closed.png,
 * only the eye band differs), and it reacts to the pointer: the
 * figure leans a few pixels toward the pointer (parallax) and a
 * touch gives a quick playful tilt. Used on the floating toggle
 * and the chat panel header as a circle (top-anchored crop), and
 * with `full` as the complete standing figure in the panel and
 * AI page empty states; small message avatars stay static.
 * `bare` drops the gradient ring (for the floating button, which
 * already has its own ring and clips the image itself).
 */
const AiAvatar = ({ gender, size = 40, typing = false, alive = false, bare = false, full = false, playing = false, onTap = null }) => {
  const base = '/images/ai-avatar-agent';
  const [blink, setBlink] = useState(false);
  const [par, setPar] = useState({ x: 0, y: 0 });
  const [tilt, setTilt] = useState(false);
  const tiltTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(tiltTimerRef.current), []);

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
        }, 300);
      }, 2100 + Math.random() * 2600);
    };
    loop();
    return () => {
      cancelled = true;
      clearTimeout(openTimer);
      clearTimeout(shutTimer);
    };
  }, [alive]);

  const onPointerMove = (e) => {
    if (!alive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    setPar({
      x: Math.max(-1, Math.min(1, nx)) * 3,
      y: Math.max(-1, Math.min(1, ny)) * 3,
    });
  };

  const onPointerDown = () => {
    if (!alive) return;
    setTilt(true);
    clearTimeout(tiltTimerRef.current);
    tiltTimerRef.current = setTimeout(() => setTilt(false), 300);
  };

  const onPointerLeave = () => setPar({ x: 0, y: 0 });

  const handlers = alive
    ? { onPointerMove, onPointerDown, onPointerLeave }
    : {};

  // Circle avatars zoom into the face (it sits in the upper-middle
  // of the portrait), so the face reads big and high in the small
  // circle instead of small and pressed to the bottom.
  const zoomStyle = full ? undefined : { transform: 'scale(1.55)', transformOrigin: '50% 56%' };

  const face = (
    <span
      className={`relative block w-full h-full overflow-hidden ${full ? '' : 'rounded-full'} ${alive ? 'ai-avatar-bob ai-avatar-glow' : ''}`}
      style={full ? undefined : { background: 'radial-gradient(circle at 50% 32%, rgba(217,70,239,.30), rgba(124,58,237,.16) 72%)' }}
    >
      <span
        className={`absolute inset-0 block ${playing ? 'ai-avatar-rock' : ''}`}
        style={alive && !playing ? {
          transform: `translate(${par.x}px, ${par.y}px) scale(${tilt ? 1.18 : 1.12}) rotate(${tilt ? -3 : 0}deg)`,
          transition: 'transform 0.25s ease',
        } : undefined}
      >
        <img
          src={`${base}.png`}
          alt=""
          className={`absolute inset-0 w-full h-full ${full ? 'object-contain' : 'object-cover object-top'}`}
          style={zoomStyle}
          loading="lazy"
        />
        {alive && (
          <img
            src={`${base}-closed.png`}
            alt=""
            aria-hidden="true"
            className={`absolute inset-0 w-full h-full ${full ? 'object-contain' : 'object-cover object-top'}`}
            style={{ ...zoomStyle, opacity: blink ? 1 : 0, transition: 'opacity 120ms ease-in-out' }}
            loading="lazy"
          />
        )}
      </span>
    </span>
  );

  if (full) {
    return (
      <span
        className={`relative inline-block shrink-0 ${alive ? 'ai-avatar-sway' : ''} ${onTap ? 'cursor-pointer' : ''}`}
        style={{ height: size, aspectRatio: '1 / 1' }}
        aria-hidden="true"
        onClick={onTap || undefined}
        {...handlers}
      >
        {face}
      </span>
    );
  }

  if (bare) {
    return (
      <span className={`block shrink-0 ${alive ? 'ai-avatar-sway' : ''} ${onTap ? 'cursor-pointer' : ''}`} style={{ width: size, height: size }} aria-hidden="true" onClick={onTap || undefined} {...handlers}>
        {face}
      </span>
    );
  }

  return (
    <span
      className={`relative inline-flex shrink-0 rounded-full p-[2px] bg-gradient-to-br from-fuchsia-500 to-violet-600 ${typing ? 'animate-pulse' : ''} ${alive ? 'ai-avatar-sway' : ''} ${onTap ? 'cursor-pointer' : ''}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
      onClick={onTap || undefined}
      {...handlers}
    >
      {face}
    </span>
  );
};

export default AiAvatar;
