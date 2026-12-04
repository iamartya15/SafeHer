import { useState, useEffect, useRef } from 'react';
import { X, Share, PlusSquare, Download } from 'lucide-react';
import { useTranslation } from '../context/i18nContext';

/**
 * "Add to Home Screen" prompt.
 *
 * Android/Chrome: captures the real beforeinstallprompt event and
 * only then offers the one-tap install. iOS Safari has no such event,
 * so it shows the manual Share → Add to Home Screen steps instead.
 * Never shows when already installed (standalone display mode) or
 * after the user dismisses it once.
 */
const DISMISS_KEY = 'safeher-install-dismissed';

export default function InstallPrompt() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const deferredRef = useRef(null);

  useEffect(() => {
    let timer;
    try {
      if (localStorage.getItem(DISMISS_KEY)) return undefined;
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true;
      if (standalone) return undefined;

      const ua = window.navigator.userAgent.toLowerCase();
      const ios = /iphone|ipad|ipod/.test(ua) && !window.MSStream;
      if (ios) {
        setIsIos(true);
        timer = setTimeout(() => setVisible(true), 5000);
        return () => clearTimeout(timer);
      }

      const onPrompt = (e) => {
        e.preventDefault();
        deferredRef.current = e;
        timer = setTimeout(() => setVisible(true), 4000);
      };
      window.addEventListener('beforeinstallprompt', onPrompt);
      return () => {
        window.removeEventListener('beforeinstallprompt', onPrompt);
        if (timer) clearTimeout(timer);
      };
    } catch {
      return undefined;
    }
  }, []);

  const dismiss = () => {
    setVisible(false);
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* noop */ }
  };

  const install = async () => {
    const prompt = deferredRef.current;
    if (!prompt) return;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch { /* user closed it */ }
    deferredRef.current = null;
    dismiss();
  };

  if (!visible) return null;

  return (
    <div
      className="fixed bottom-24 inset-x-4 sm:left-auto sm:right-4 sm:w-96 z-[1500] rounded-3xl p-4 shadow-2xl"
      style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
      role="dialog"
      aria-label="Install SafeHer"
    >
      <div className="flex gap-3">
        <img src="/icon-192.png" alt="" className="w-11 h-11 rounded-xl shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>{t('ipTitle')}</p>
          <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {isIos
              ? t('ipIos')
              : t('ipAndroid')}
          </p>
          {!isIos && (
            <button
              onClick={install}
              className="mt-2.5 px-4 py-2 rounded-lg text-xs font-bold text-white flex items-center gap-1.5"
              style={{ background: 'linear-gradient(135deg, #d946ef, #7c3aed)' }}
            >
              <Download className="w-3.5 h-3.5" /> {t('ipInstall')}
            </button>
          )}
          {isIos && (
            <p className="mt-2 flex items-center gap-2 text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
              <Share className="w-4 h-4 text-fuchsia-400" /> Share
              <span style={{ color: 'var(--text-muted)' }}>→</span>
              <PlusSquare className="w-4 h-4 text-fuchsia-400" /> Add to Home Screen
            </p>
          )}
        </div>
        <button onClick={dismiss} className="self-start p-1.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full shrink-0" style={{ color: 'var(--text-muted)' }} aria-label={t('ipClose')}>
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
