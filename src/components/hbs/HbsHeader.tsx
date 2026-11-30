import React from 'react';
import { ArrowLeft, Sparkles } from 'lucide-react';

interface HbsHeaderProps {
  appTitle: string;
  badgeLabel?: string;
  portalUrl?: string;
}

export const HbsHeader: React.FC<HbsHeaderProps> = ({
  appTitle,
  badgeLabel = 'Mathe Kl. 5–7',
  portalUrl = 'https://appportalhbs.vercel.app',
}) => {
  return (
    <header className="bg-white/95 border-b border-hbs-slate-border/70 sticky top-0 z-40 backdrop-blur-md w-full">
      <div className="w-full max-w-[2100px] mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-hbs-blue-soft p-1 sm:p-1.5 flex items-center justify-center border border-hbs-blue/20 shadow-xs shrink-0 bg-white">
            <img src="/Siegel_bunt.png" alt="Heimbürgeschule Kahla Siegel" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-hbs-blue truncate">
                Heimbürgeschule Kahla
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-hbs-teal bg-hbs-teal-light px-2 py-0.5 rounded-full border border-hbs-teal/20">
                <Sparkles className="w-3 h-3" aria-hidden="true" /> {badgeLabel}
              </span>
            </div>
            <h1 className="text-sm sm:text-lg font-black text-hbs-slate-dark tracking-tight truncate">
              {appTitle}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={portalUrl}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 sm:px-4 text-xs sm:text-sm font-bold text-hbs-slate hover:text-hbs-blue hover:bg-hbs-blue-light/50 rounded-xl transition-all border border-transparent hover:border-hbs-blue/20 active:scale-95"
            title="Zurück zum App-Portal"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Zum Portal</span>
          </a>
        </div>
      </div>
    </header>
  );
};
