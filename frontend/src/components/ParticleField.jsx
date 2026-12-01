import { useEffect, useRef } from 'react';

/**
 * Interactive ambient particle field (Round-3, the "Innovathon
 * feel"): a fixed canvas behind all content. Soft palette-tinted
 * particles drift slowly, link to nearby particles with faint lines,
 * and REACT to the pointer — particles inside the pointer radius are
 * gently repelled and draw a link line to the pointer, so touching
 * or moving across the page visibly stirs the field.
 *
 * Guardrails: pointer-events none (never blocks taps/scrolls, the
 * listener is on window), particle count capped by viewport width,
 * DPR capped, animation pauses when the tab is hidden, and under
 * prefers-reduced-motion it renders ONE static frame and never
 * animates or reacts. Colours come from the --brand / --brand-violet
 * tokens and follow theme switches live.
 */
const ParticleField = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const DPR = Math.min(window.devicePixelRatio || 1, 1.75);

    let width = 0;
    let height = 0;
    let particles = [];
    let raf = 0;
    let running = false;
    const pointer = { x: -9999, y: -9999, active: false };

    const readColors = () => {
      const cs = getComputedStyle(document.documentElement);
      return {
        brand: (cs.getPropertyValue('--brand') || '#E879F9').trim(),
        violet: (cs.getPropertyValue('--brand-violet') || '#A78BFA').trim(),
        light: document.documentElement.getAttribute('data-theme') === 'light'
      };
    };
    let colors = readColors();

    const hexToRgb = (hex) => {
      const h = hex.replace('#', '');
      const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };

    const seed = () => {
      const count = Math.max(24, Math.min(85, Math.floor(width / 16)));
      particles = Array.from({ length: count }, (_, i) => {
        const bvx = (Math.random() - 0.5) * 0.26;
        const bvy = (Math.random() - 0.5) * 0.26;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: bvx,
          vy: bvy,
          bvx,
          bvy,
          r: 1 + Math.random() * 1.8,
          violet: i % 3 === 0
        };
      });
      // Test/debug handle (also handy for support): read-only view.
      window.__particleField = {
        count: () => particles.length,
        positions: () => particles.map((p) => [Math.round(p.x), Math.round(p.y)]),
        pointer: () => ({ ...pointer })
      };
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * DPR);
      canvas.height = Math.floor(height * DPR);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      seed();
      if (reducedMotion) drawFrame(false);
    };

    const drawFrame = (react = true) => {
      ctx.clearRect(0, 0, width, height);
      const [br, bg, bb] = hexToRgb(colors.brand);
      const [vr, vg, vb] = hexToRgb(colors.violet);
      const dotAlpha = colors.light ? 0.5 : 0.55;
      const linkDist = 88;
      const pointerDist = 150;

      // Particle-to-particle links
      ctx.lineWidth = 1;
      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i];
        for (let j = i + 1; j < particles.length; j += 1) {
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < linkDist * linkDist) {
            const alpha = (1 - Math.sqrt(d2) / linkDist) * (colors.light ? 0.16 : 0.13);
            ctx.strokeStyle = `rgba(${vr}, ${vg}, ${vb}, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Pointer links
      if (react && pointer.active) {
        for (const p of particles) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const d = Math.hypot(dx, dy);
          if (d < pointerDist) {
            const alpha = (1 - d / pointerDist) * 0.45;
            ctx.strokeStyle = `rgba(${br}, ${bg}, ${bb}, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
      }

      // Dots
      for (const p of particles) {
        const [r, g, b] = p.violet ? [vr, vg, vb] : [br, bg, bb];
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${dotAlpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const step = () => {
      const pointerDist = 140;
      const MAXV = 3.2;
      for (const p of particles) {
        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const d = Math.hypot(dx, dy);
          if (d > 0.01 && d < pointerDist) {
            // Firm but capped push away from the pointer — strong
            // enough to read clearly even at low frame rates.
            const kick = (1 - d / pointerDist) * 0.28;
            p.vx += (dx / d) * kick;
            p.vy += (dy / d) * kick;
          }
        }
        // Ease velocity back toward the particle's own drift so the
        // field never stalls and never runs away.
        p.vx += (p.bvx - p.vx) * 0.012;
        p.vy += (p.bvy - p.vy) * 0.012;
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > MAXV) { p.vx = (p.vx / sp) * MAXV; p.vy = (p.vy / sp) * MAXV; }
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;
        if (p.y < -12) p.y = height + 12;
        if (p.y > height + 12) p.y = -12;
      }
      drawFrame(true);
    };

    const loop = () => {
      if (!running) return;
      step();
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (running || reducedMotion) return;
      running = true;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    const onPointer = (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };
    const onPointerLeave = () => { pointer.active = false; pointer.x = -9999; pointer.y = -9999; };
    const onVisibility = () => { if (document.hidden) stop(); else start(); };
    const themeObserver = new MutationObserver(() => {
      colors = readColors();
      if (reducedMotion) drawFrame(false);
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    let resizeTimer = 0;
    const onResize = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 180); };

    resize();
    if (!reducedMotion) {
      window.addEventListener('pointermove', onPointer, { passive: true });
      window.addEventListener('pointerdown', onPointer, { passive: true });
      window.addEventListener('pointerleave', onPointerLeave);
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('resize', onResize);
      start();
    }

    return () => {
      stop();
      themeObserver.disconnect();
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
      delete window.__particleField;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="particle-field"
      style={{ position: 'fixed', inset: 0, zIndex: -2, pointerEvents: 'none' }}
    />
  );
};

export default ParticleField;
