import React from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: 'maroon' | 'green' | 'amber' | 'red' | 'blue';
  onClick?: () => void;
}

const ACCENT_ICON_BG: Record<NonNullable<StatCardProps['accent']>, string> = {
  maroon: 'bg-brand-maroon/10 text-brand-maroon border-brand-maroon/20',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtitle,
  icon,
  accent = 'maroon',
  onClick,
}) => {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`w-full text-left bg-white border border-gray-200/90 rounded-md p-4 shadow-sm flex items-start justify-between gap-3 ${
        onClick ? 'hover:border-brand-maroon/40 hover:bg-brand-maroon/[0.02] cursor-pointer' : ''
      }`}
    >
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
        <p className="mt-1.5 text-2xl font-bold tracking-tight text-gray-900">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-gray-500 truncate">{subtitle}</p>}
      </div>
      <div
        className={`w-10 h-10 shrink-0 rounded-md border flex items-center justify-center ${ACCENT_ICON_BG[accent]}`}
      >
        {icon}
      </div>
    </Comp>
  );
};
