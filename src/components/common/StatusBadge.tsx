import React from 'react';

export type BadgeTone = 'navy' | 'crimson' | 'emerald' | 'amber' | 'slate' | 'sky' | 'violet';

const toneClasses: Record<BadgeTone, string> = {
  navy: 'bg-[#0B1D3A]/10 text-[#0B1D3A] border-[#0B1D3A]/20',
  crimson: 'bg-red-50 text-[#A81B33] border-red-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  violet: 'bg-violet-50 text-violet-700 border-violet-200',
};

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  dot?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  tone = 'slate',
  dot = false,
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${toneClasses[tone]}`}
    >
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current" />}
      {label}
    </span>
  );
};
