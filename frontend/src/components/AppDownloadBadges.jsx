import { Smartphone, Globe, Check, Zap, Download } from 'lucide-react';
import { useTranslation } from '../context/i18nContext';

export const AppDownloadBadges = () => {
  const { t } = useTranslation();

  return (
    <section className="py-20 px-4 md:px-8 max-w-7xl mx-auto space-y-12">
      
      {/* Download Banner */}
      <div className="glass-card app-download-banner rounded-3xl p-8 md:p-12 border border-fuchsia-500/30 bg-gradient-to-r from-slate-950 via-purple-950/40 to-slate-950 flex flex-col lg:flex-row items-center justify-between gap-8 relative overflow-hidden shadow-2xl">
        <div className="absolute -top-24 -left-24 w-72 h-72 bg-fuchsia-600/10 rounded-full blur-3xl" />
        
        <div className="space-y-4 max-w-xl text-center lg:text-left z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fuchsia-500/20 text-fuchsia-300 text-xs font-bold uppercase tracking-wider border border-fuchsia-500/30">
            <Smartphone className="w-3.5 h-3.5" /> Mobile & Web Ecosystem
          </div>
          <h2 className="text-3xl md:text-4xl font-extrabold text-white">
            {t('appDownloadTitle')}
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            {t('appDownloadSubtitle')}
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-4">
            {/* SafeHer is a web app: there is no Play Store / App Store app.
                This button opens the real web app instead of a store link. */}
            <a
              href="/register"
              className="inline-flex items-center gap-3 bg-slate-900 hover:bg-slate-800 border border-white/20 text-white font-bold py-3 px-6 rounded-2xl transition-all shadow-lg hover:scale-105 group"
            >
              <Globe className="w-7 h-7 text-emerald-400" />
              <div className="text-left">
                <div className="text-[10px] text-slate-400 uppercase font-semibold leading-none">No download needed</div>
                <div className="text-base font-extrabold leading-tight">Open Web App</div>
              </div>
            </a>

            {/* Direct Web Access button */}
            <a
              href="#guest-sos"
              className="btn-secondary py-3.5 px-6 text-xs font-bold flex items-center gap-2"
            >
              <Globe className="w-4 h-4 text-purple-400" /> Instant Web SOS
            </a>
          </div>
        </div>

        {/* Feature Comparison Table */}
        <div className="w-full lg:w-96 glass-card rounded-2xl p-6 border border-white/10 space-y-4 text-xs z-10 bg-slate-950/70">
          <h3 className="font-bold text-white text-sm border-b border-white/10 pb-3 flex items-center gap-2">
            <Zap className="w-4 h-4 text-fuchsia-400" /> {t('webVsAppTitle')}
          </h3>

          <div className="space-y-3">
            <div className="flex justify-between items-center text-slate-300">
              <span>Instant Guest SOS (No Login)</span>
              <span className="font-bold text-emerald-400 flex items-center gap-1"><Check className="w-3.5 h-3.5"/> Web</span>
            </div>
            <div className="flex justify-between items-center text-slate-300 border-t border-white/5 pt-2">
              <span>Live GPS WhatsApp Share</span>
              <span className="font-bold text-emerald-400 flex items-center gap-1"><Check className="w-3.5 h-3.5"/> Web</span>
            </div>
            <div className="flex justify-between items-center text-slate-300 border-t border-white/5 pt-2">
              <span>Offline Shake-to-SOS (SMS)</span>
              <span className="font-bold text-amber-400 flex items-center gap-1">Planned</span>
            </div>
            <div className="flex justify-between items-center text-slate-300 border-t border-white/5 pt-2">
              <span>Background Bluetooth Mesh</span>
              <span className="font-bold text-amber-400 flex items-center gap-1">Planned</span>
            </div>
          </div>
        </div>

      </div>

    </section>
  );
};

export default AppDownloadBadges;
