import { useState, useEffect } from 'react';

/**
 * Crossfading rotator for DECORATIVE images only (aria-hidden,
 * alt=""). Cycles every ~6s with a soft opacity crossfade. When the
 * user prefers reduced motion, no interval runs and the first image
 * stays static. Never used for SafePlaces place cards (icon-only by
 * standing rule) or for any image that carries information.
 */
export const ImageRotator = ({ images, className = '', imgClassName = '', intervalMs = 6000 }) => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!images || images.length < 2) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % images.length), intervalMs);
    return () => clearInterval(id);
  }, [images, intervalMs]);

  if (!images || images.length === 0) return null;

  return (
    <div className={className} aria-hidden="true">
      {images.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          draggable="false"
          loading={i === 0 ? 'eager' : 'lazy'}
          className={`${imgClassName} transition-opacity duration-1000 ${i === index ? 'opacity-100' : 'opacity-0'}`}
        />
      ))}
    </div>
  );
};

export default ImageRotator;
