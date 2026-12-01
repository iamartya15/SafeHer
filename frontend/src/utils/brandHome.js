/**
 * Brand ("SafeHer AI") click behaviour, owner request 1 Dec 2026:
 * wherever the user is — another page, or scrolled down on Home
 * itself — clicking the brand takes them to the Home page opened at
 * the very top. Cross-page: App.jsx watches for the flag after the
 * route change and scrolls to the top once Home has mounted.
 */
export const BRAND_HOME_FLAG = 'sh-brand-home';

export function brandHomeClick(e, navigate, pathname) {
  if (e) e.preventDefault();
  if (pathname === '/') {
    window.scrollTo({ top: 0, behavior: 'auto' });
  } else {
    try { sessionStorage.setItem(BRAND_HOME_FLAG, '1'); } catch (err) { /* private mode */ }
    navigate('/');
  }
}
