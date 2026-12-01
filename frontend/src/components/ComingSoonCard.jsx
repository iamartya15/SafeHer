import { CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';

const ComingSoonCard = ({ title, description, icon: Icon, gradient }) => {
  return (
    <motion.div
      whileHover={{ y: -5, scale: 1.02 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className={`glass-card rounded-2xl p-4 relative overflow-hidden group border border-white/5 transition-all flex flex-col justify-between h-full hover:shadow-2xl`}
    >
      <div className={`absolute inset-0 bg-gradient-to-br ${gradient} opacity-0 group-hover:opacity-10 transition-opacity duration-500`} />
      <div className={`absolute -top-10 -right-10 w-32 h-32 bg-gradient-to-br ${gradient} rounded-full blur-3xl opacity-20 group-hover:opacity-40 transition-opacity duration-700`} />

      <div className="relative z-10 space-y-3 flex-1">
        <div className="flex justify-between items-start gap-2">
          <div className={`w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center border border-white/10 group-hover:bg-white/10 transition-colors shadow-lg shrink-0`}>
            {Icon && <Icon className="w-5 h-5 text-white opacity-90 group-hover:opacity-100 group-hover:scale-110 transition-transform duration-300" />}
          </div>
          <span className="coming-soon-badge inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest shrink-0">
            <CheckCircle2 className="w-3 h-3 text-fuchsia-500" /> Coming Soon
          </span>
        </div>

        <div>
          <h3 className="text-base font-extrabold text-white mb-1 tracking-tight group-hover:text-fuchsia-100 transition-colors">{title}</h3>
          <p className="text-xs text-slate-400 leading-relaxed group-hover:text-slate-300 transition-colors line-clamp-2">
            {description}
          </p>
        </div>
      </div>
    </motion.div>
  );
};

export default ComingSoonCard;
