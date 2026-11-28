import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface InfoTooltipProps {
  term: string;
  explanation: string;
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({ term, explanation }) => {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center align-middle ml-1">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label={`Explain ${term}`}
        className="text-slate-400 hover:text-cyan-400 focus-visible:outline-none focus-visible:text-cyan-400 cursor-pointer"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-40 w-64 rounded-xl border border-white/15 bg-slate-950 px-3 py-2.5 text-left text-[11px] font-normal text-slate-200 shadow-xl leading-relaxed pointer-events-none"
        >
          <span className="block font-semibold text-cyan-300 mb-0.5">{term}</span>
          {explanation}
        </span>
      )}
    </span>
  );
};
