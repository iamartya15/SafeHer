import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Site-wide scroll reveal (2.3). Mounted once at App level so the
 * .reveal / .reveal-stagger fade-up works on EVERY page, not just
 * Home (which had its own observer in 2.2). Re-scans on route change
 * and picks up late-mounted elements (lazy routes, data-driven
 * cards) through a MutationObserver that only wakes when a mutation
 * actually adds a reveal target. All animation is CSS
 * transform/opacity and is disabled under prefers-reduced-motion
 * (see index.css, where .reveal renders visible with no transition).
 */
export const RevealObserver = () => {
  const location = useLocation();

  useEffect(() => {
    const selector = '.reveal, .reveal-stagger';

    if (!('IntersectionObserver' in window)) {
      document.querySelectorAll(selector).forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          io.unobserve(e.target);
        }
      }),
      { threshold: 0.08 }
    );

    const watch = (root) => {
      root.querySelectorAll(selector).forEach((el) => {
        if (!el.classList.contains('is-visible')) io.observe(el);
      });
    };

    watch(document);

    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (node.nodeType !== 1) return;
          if (node.matches(selector)) io.observe(node);
          else watch(node);
        });
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [location.pathname]);

  return null;
};

export default RevealObserver;
