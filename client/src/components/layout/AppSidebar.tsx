import React from 'react';
import {
  Bell,
  Building2,
  CalendarDays,
  History,
  LayoutDashboard,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { AiStatus, AppPage } from '../../types';

interface AppSidebarProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  notificationCount: number;
  conflictCount: number;
  aiStatus?: AiStatus;
  onRequestReset: () => void;
}

const NAV_ITEMS: Array<{
  id: AppPage;
  label: string;
  description: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', description: 'Overview & KPIs', Icon: LayoutDashboard },
  { id: 'timetable', label: "Today's Timetable", description: 'Schedule & Filters', Icon: CalendarDays },
  { id: 'disruption', label: 'AI Disruption Center', description: 'Report & Reschedule', Icon: Sparkles },
  { id: 'history', label: 'Change History', description: 'Audit & Diffs', Icon: History },
  { id: 'notifications', label: 'Notifications', description: 'Student Notices', Icon: Bell },
  { id: 'resources', label: 'Resources & Slots', description: 'Faculty & Labs', Icon: Building2 },
];

export const AppSidebar: React.FC<AppSidebarProps> = ({
  currentPage,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  notificationCount,
  conflictCount,
  aiStatus,
  onRequestReset,
}) => {
  const handleSelect = (page: AppPage) => {
    onNavigate(page);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-gray-200">
      <div className="px-4 py-3.5 border-b border-gray-200 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-brand-maroon text-white text-xs font-bold">
              CR
            </span>
            <span className="text-sm font-bold text-gray-900 tracking-tight">ClassRescue</span>
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-gray-500">Coordinator Portal &middot; AIgnite 2026</p>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded p-1 text-gray-400 hover:text-gray-700"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Main navigation">
        {NAV_ITEMS.map(({ id, label, description, Icon }) => {
          const active = currentPage === id;
          return (
            <button
              key={id}
              id={`nav-${id}`}
              type="button"
              onClick={() => handleSelect(id)}
              className={`w-full flex items-center gap-3 rounded-md px-3 py-2.5 text-left border ${
                active
                  ? 'bg-brand-maroon/10 border-brand-maroon/25 text-brand-maroon'
                  : 'bg-transparent border-transparent text-gray-700 hover:bg-gray-100/80 hover:text-gray-900'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-brand-maroon' : 'text-gray-400'}`} />
              <div className="min-w-0 flex-1">
                <p className={`text-sm leading-tight truncate ${active ? 'font-semibold' : 'font-medium'}`}>
                  {label}
                </p>
                <p className="text-[11px] text-gray-500 leading-tight truncate mt-0.5">{description}</p>
              </div>
              {id === 'notifications' && notificationCount > 0 && (
                <span className="inline-flex items-center justify-center rounded-md bg-brand-mustard px-1.5 py-0.5 text-[10px] font-bold text-gray-900">
                  {notificationCount}
                </span>
              )}
              {id === 'timetable' && conflictCount > 0 && (
                <span className="inline-flex items-center justify-center rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {conflictCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-gray-200 space-y-2.5 bg-gray-50/70">
        <div className="rounded-md border border-gray-200 bg-white p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
            <ShieldCheck className="w-3.5 h-3.5 text-brand-maroon shrink-0" />
            <span>Parser Engine</span>
          </div>
          <p className="mt-1 text-xs font-medium text-gray-900">
            {aiStatus?.configured ? `Gemini AI (${aiStatus.model})` : 'Deterministic Fallback'}
          </p>
          <p className="mt-0.5 text-[11px] text-gray-500">
            {aiStatus?.configured
              ? 'API connected · validated locally'
              : 'Set GEMINI_API_KEY for live LLM'}
          </p>
        </div>

        <button
          id="sidebar-reset-demo-btn"
          type="button"
          onClick={onRequestReset}
          className="w-full rscoe-btn-ghost text-xs py-2"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Sample Timetable
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-[calc(100vh-1px)]">{navContent}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-gray-900/40" onClick={onCloseMobile} />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-xl">{navContent}</aside>
        </div>
      )}
    </>
  );
};
