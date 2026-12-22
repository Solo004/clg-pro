import React from 'react';
import { Menu } from 'lucide-react';
import { CollegeEmblem } from '../common/CollegeEmblem';

interface InstitutionalHeaderProps {
  onOpenMobileMenu: () => void;
}

/**
 * Mirrors the exact JSPM's RSCOE institutional top masthead:
 * White background, left/right emblems, centered 4-line institutional lockup,
 * and 2px solid maroon bottom border.
 */
export const InstitutionalHeader: React.FC<InstitutionalHeaderProps> = ({ onOpenMobileMenu }) => {
  return (
    <header className="w-full bg-white border-b-2 border-brand-maroon/90 shadow-sm relative z-30">
      <div className="w-full max-w-[98%] xl:max-w-[96%] mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            id="mobile-menu-btn"
            onClick={onOpenMobileMenu}
            className="lg:hidden rounded-md border border-gray-200 p-2 text-gray-700 hover:bg-gray-100 hover:text-brand-maroon"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <CollegeEmblem
            variant="jspm"
            className="w-11 h-11 sm:w-14 sm:h-14 md:w-16 md:h-16 lg:w-[74px] lg:h-[74px] shrink-0"
          />
        </div>

        <div className="flex-1 text-center min-w-0 px-1">
          <p className="text-[11px] sm:text-xs md:text-sm font-bold text-gray-900 leading-tight">
            JSPM&apos;s
          </p>
          <p className="text-xs sm:text-[15px] md:text-lg lg:text-xl font-bold tracking-tight text-gray-900 leading-tight truncate sm:whitespace-normal">
            Rajarshi Shahu College of Engineering, Tathawade Pune-33
          </p>
          <p className="hidden sm:block text-[11px] md:text-xs text-gray-700 font-medium leading-snug mt-0.5">
            (An Empowered Autonomous Institute Affiliated to Savitribai Phule Pune University, Pune)
          </p>
          <p className="text-[11px] sm:text-xs md:text-[13.5px] font-bold text-brand-maroon leading-tight mt-0.5">
            Department of Computer Engineering &middot; ClassRescue
          </p>
        </div>

        <div className="shrink-0">
          <CollegeEmblem
            variant="rscoe"
            className="w-11 h-11 sm:w-14 sm:h-14 md:w-16 md:h-16 lg:w-[74px] lg:h-[74px] shrink-0"
          />
        </div>
      </div>
    </header>
  );
};
