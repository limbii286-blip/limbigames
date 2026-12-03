import React from 'react';
import { formatTryExact } from '../../utils/format';

interface TooltipPayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
  fill?: string;
  payload?: {
    fullName?: string;
    name?: string;
    day?: string;
    monthName?: string;
  };
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string | number;
  showTotal?: boolean;
}

export const ChartTooltip: React.FC<ChartTooltipProps> = ({
  active,
  payload,
  label,
  showTotal = false,
}) => {
  if (!active || !payload || payload.length === 0) return null;

  const firstPayload = payload[0]?.payload;
  const title =
    firstPayload?.fullName ||
    firstPayload?.monthName ||
    (label !== undefined && label !== '' ? String(label) : firstPayload?.name || '');

  const numericTotal = showTotal
    ? payload.reduce((sum, entry) => sum + (Number(entry.value) || 0), 0)
    : 0;

  return (
    <div className="pointer-events-none select-none rounded-xl bg-white/95 backdrop-blur-sm border border-slate-200/90 shadow-lg px-3.5 py-2.5 text-xs min-w-[160px]">
      {title && (
        <div className="font-extrabold text-[#0B1D3A] border-b border-slate-100 pb-1.5 mb-1.5">
          {title}
        </div>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const color = entry.color || entry.fill || '#0B1D3A';
          const numVal = Number(entry.value);
          return (
            <div key={`${entry.name || idx}`} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-slate-600 font-medium">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: color }}
                />
                <span>{entry.name}</span>
              </span>
              <span className="font-extrabold text-slate-900 tabular-nums">
                {Number.isNaN(numVal) ? String(entry.value ?? '—') : formatTryExact(numVal)}
              </span>
            </div>
          );
        })}
      </div>
      {showTotal && payload.length > 1 && (
        <div className="mt-1.5 pt-1.5 border-t border-slate-100 flex items-center justify-between gap-4">
          <span className="font-bold text-slate-700">Toplam</span>
          <span className="font-extrabold text-[#0B1D3A] tabular-nums">
            {formatTryExact(numericTotal)}
          </span>
        </div>
      )}
    </div>
  );
};
