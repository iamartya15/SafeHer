import { motion } from 'framer-motion';
import { Map as MapIcon, Users, UserMinus, Activity, AlertTriangle } from 'lucide-react';
import { MISSING_WOMEN_STATS } from '../data/verifiedData';

export const MissingDashboard = () => {
  return (
    <div className="missing-dash min-h-screen pt-24 px-4 md:px-8 pb-20 max-w-7xl mx-auto space-y-12">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
        <div className="inline-flex items-center gap-2 text-red-400 font-bold uppercase tracking-wider text-sm">
          <UserMinus className="w-4 h-4" /> Official Missing Persons Data
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold text-white">Missing Women & Children</h1>
        <p className="text-slate-400 max-w-3xl text-lg leading-relaxed">
          Verified data sourced directly from the <span className="font-semibold text-slate-300">{MISSING_WOMEN_STATS.source}</span>, covering {MISSING_WOMEN_STATS.year}. This dashboard presents those official figures to raise awareness and mobilize community resources.
        </p>
      </motion.div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: 'Total Missing Women', val: MISSING_WOMEN_STATS.totalMissingWomen, icon: Users, color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/20' },
          { label: 'Total Missing Girls', val: MISSING_WOMEN_STATS.totalMissingGirls, icon: UserMinus, color: 'text-orange-400', bg: 'bg-orange-500/10', border: 'border-orange-500/20' },
          { label: 'Women + Girls (Total)', val: MISSING_WOMEN_STATS.totalCombined, icon: Activity, color: 'text-green-400', bg: 'bg-green-500/10', border: 'border-green-500/20' },
          { label: 'Madhya Pradesh (Highest)', val: MISSING_WOMEN_STATS.highestState.total, icon: MapIcon, color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20' }
        ].map((s, i) => (
          <div key={i} className={`glass-card rounded-2xl p-6 border ${s.border} shadow-xl flex items-center gap-5 relative overflow-hidden group hover:bg-white/5 transition-colors`}>
             <div className={`w-14 h-14 rounded-2xl ${s.bg} flex items-center justify-center ${s.color} shrink-0`}>
                <s.icon className="w-7 h-7" />
             </div>
             <div>
                <h4 className={`text-2xl font-black tracking-tight ${s.color}`}>{s.val}</h4>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide mt-1">{s.label}</p>
             </div>
             <div className={`absolute -bottom-6 -right-6 w-24 h-24 ${s.bg} rounded-full blur-2xl opacity-50 group-hover:opacity-100 transition-opacity`} />
          </div>
        ))}
      </div>

      {/* Advanced Data Visualization Section */}
      <div className="glass-card rounded-3xl border border-white/10 overflow-hidden">
        
        <div className="border-b border-white/10 bg-slate-900/50 p-4 md:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
           <h3 className="text-2xl font-bold text-white flex items-center gap-3">
             <MapIcon className="w-6 h-6 text-fuchsia-400" /> National Overview
           </h3>
        </div>

        <div className="p-6 md:p-8 min-h-[400px]">
             <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
               <div className="space-y-6">
                 {MISSING_WOMEN_STATS.stateWise.map((st, i) => {
                    const maxMissing = Math.max(...MISSING_WOMEN_STATS.stateWise.map((s) => s.missing));
                    const missingPct = (st.missing / maxMissing) * 100;
                    
                    return (
                      <div key={i} className="space-y-2 group">
                        <div className="flex justify-between text-sm">
                          <span className="font-semibold text-slate-200">{st.state}</span>
                          <div className="text-right">
                             <span className="font-bold text-red-400">{st.missing.toLocaleString('en-IN')}</span>
                          </div>
                        </div>
                        <div className="relative w-full bg-slate-800 rounded-full h-3 overflow-hidden border border-slate-700">
                          {/* Missing Bar */}
                          <div className="absolute top-0 left-0 bg-red-500/80 h-full rounded-full transition-all duration-1000" style={{ width: `${Math.min(missingPct, 100)}%` }} />
                        </div>
                      </div>
                    )
                 })}
               </div>
               
               {/* Highest-burden states summary (real data, replaces the old
                   GIS placeholder: a district-level interactive map is
                   planned, not yet available, so we show the top states
                   from the same verified dataset instead). */}
               <div className="p-8 border border-white/5 bg-white/5 rounded-2xl h-full relative overflow-hidden">
                  <h4 className="text-lg font-bold text-slate-200 mb-1 flex items-center gap-2">
                    <MapIcon className="w-5 h-5 text-fuchsia-400" /> Highest Reported Cases
                  </h4>
                  <p className="text-xs text-slate-500 mb-6">States with the most missing women and girls in this dataset.</p>
                  <div className="space-y-5">
                    {[...MISSING_WOMEN_STATS.stateWise].sort((a, b) => b.missing - a.missing).slice(0, 3).map((st, i) => (
                      <div key={i} className="flex items-center justify-between gap-4 border-b border-white/5 pb-4 last:border-0 last:pb-0">
                        <div>
                          <p className="font-bold text-slate-100">{st.state}</p>
                          <p className="text-[11px] text-slate-500">Women + girls reported missing, 2019–2021</p>
                        </div>
                        <p className="text-xl font-black text-red-400">{st.missing.toLocaleString('en-IN')}</p>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-600 mt-6">A district-level interactive map is planned for a future version. The figures above are from the verified dataset shown on this page, not live data.</p>
               </div>
             </div>

        </div>
      </div>
      
      {/* Alert Banner */}
      <div className="glass-card rounded-2xl p-6 border border-amber-500/30 bg-amber-500/5 flex items-start gap-4">
        <AlertTriangle className="w-6 h-6 text-amber-500 shrink-0 mt-0.5" />
        <div>
          <h4 className="text-sm font-bold text-amber-400 mb-1">Important Notice Regarding Missing Persons</h4>
          <p className="text-xs text-slate-300 leading-relaxed max-w-4xl">
            In India, there is <strong className="text-white">NO 24-HOUR WAITING PERIOD</strong> required to file a missing person report for women or children. If you suspect someone is missing or in danger, approach the nearest police station immediately and demand an FIR. If refused, invoke your right to a Zero FIR.
          </p>
        </div>
      </div>

    </div>
  );
};

export default MissingDashboard;
