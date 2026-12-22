import React from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, RefreshCw, XCircle } from 'lucide-react';

export type BadgeVariant = 'available' | 'confirmed' | 'conflict' | 'unavailable' | 'modified' | 'scheduled' | 'cancelled' | 'mustard' | 'neutral';

interface StatusBadgeProps {
  variant: BadgeVariant;
  label?: string;
  showIcon?: boolean;
  className?: string;
}

const STYLES: Record<BadgeVariant, { classes: string; defaultLabel: string; Icon: React.FC<{ className?: string }> }> = {
  available: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    defaultLabel: 'Available',
    Icon: CheckCircle2,
  },
  confirmed: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    defaultLabel: 'Confirmed',
    Icon: CheckCircle2,
  },
  conflict: {
    classes: 'bg-red-50 text-red-700 border-red-200',
    defaultLabel: 'Conflict',
    Icon: AlertTriangle,
  },
  unavailable: {
    classes: 'bg-red-50 text-red-700 border-red-200',
    defaultLabel: 'Unavailable',
    Icon: XCircle,
  },
  modified: {
    classes: 'bg-amber-50 text-amber-800 border-amber-300',
    defaultLabel: 'Modified',
    Icon: RefreshCw,
  },
  scheduled: {
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
    defaultLabel: 'Scheduled',
    Icon: CalendarClock,
  },
  cancelled: {
    classes: 'bg-gray-100 text-gray-600 border-gray-300',
    defaultLabel: 'Cancelled',
    Icon: XCircle,
  },
  mustard: {
    classes: 'bg-brand-mustard text-gray-900 border-brand-mustard-dark/40',
    defaultLabel: 'Recommended',
    Icon: CheckCircle2,
  },
  neutral: {
    classes: 'bg-gray-100 text-gray-700 border-gray-200',
    defaultLabel: 'Info',
    Icon: CalendarClock,
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  variant,
  label,
  showIcon = true,
  className = '',
}) => {
  const cfg = STYLES[variant];
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cfg.classes} ${className}`}
    >
      {showIcon && <Icon className="w-3.5 h-3.5 shrink-0" />}
      <span>{label || cfg.defaultLabel}</span>
    </span>
  );
};
