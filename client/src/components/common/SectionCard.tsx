import React from 'react';

interface SectionCardProps {
  title: string;
  badge?: string;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

/**
 * Institutional card with solid brand-maroon header bar matching JSPM's RSCOE PBL Portal cards.
 */
export const SectionCard: React.FC<SectionCardProps> = ({
  title,
  badge,
  rightSlot,
  children,
  className = '',
  bodyClassName = 'p-5',
}) => {
  return (
    <section className={`rscoe-card ${className}`}>
      <div className="rscoe-card-header">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="rscoe-card-title truncate">{title}</h2>
          {badge && (
            <span className="hidden sm:inline-flex items-center rounded-md bg-brand-mustard px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gray-900 shrink-0">
              {badge}
            </span>
          )}
        </div>
        {rightSlot && <div className="shrink-0 flex items-center gap-2">{rightSlot}</div>}
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
};
