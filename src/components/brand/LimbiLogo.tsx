import React from 'react';

interface LimbiLogoProps {
  compact?: boolean;
  logoUrl?: string;
}

export const LimbiLogo: React.FC<LimbiLogoProps> = ({ compact = false, logoUrl }) => {
  return (
    <div className="flex flex-col items-center select-none">
      <div className="flex items-center gap-2.5">
        {logoUrl ? (
          <img
            src={logoUrl}
            alt="Limbigames Logo"
            className={
              compact
                ? 'w-10 h-10 rounded-full object-contain shadow-sm'
                : 'w-14 h-14 rounded-full object-contain shadow-sm'
            }
          />
        ) : (
          <svg
            viewBox="0 0 80 80"
            className={compact ? 'w-10 h-10' : 'w-14 h-14'}
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="Limbigames Lotus Die"
          >
            <circle cx="40" cy="40" r="37" fill="#FBF6EC" stroke="#C59B5F" strokeWidth="3.5" />
            {[0, 40, 80, 120, 160, 200, 240, 280, 320].map((deg, idx) => (
              <path
                key={deg}
                d="M40 12 C44 22 44 30 40 36 C36 30 36 22 40 12 Z"
                fill={idx % 2 === 0 ? '#C41E3A' : '#7F1D1D'}
                transform={`rotate(${deg} 40 40)`}
              />
            ))}
            <circle cx="40" cy="40" r="12" fill="#FBF6EC" />
            <polygon
              points="40,32 47.6,37.5 44.7,46.5 35.3,46.5 32.4,37.5"
              fill="none"
              stroke="#7F1D1D"
              strokeWidth="1.8"
            />
            <circle cx="40" cy="40" r="2.2" fill="#7F1D1D" />
          </svg>
        )}
        <div className="text-left">
          <div
            className={`font-extrabold tracking-tight text-[#0B1D3A] leading-none ${
              compact ? 'text-base' : 'text-lg'
            }`}
          >
            LIMBIGAMES
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <span className="h-[2px] w-3 bg-[#A81B33] rounded-full" />
            <span className="text-[9.5px] font-bold tracking-[0.14em] text-slate-500 uppercase">
              KONTROL PANELİ
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
