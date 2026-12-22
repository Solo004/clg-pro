import React, { useMemo, useState } from 'react';
import { RefreshCw, Search, ShieldCheck, Sparkles, AlertTriangle } from 'lucide-react';
import type { TimetableEntry, ValidationResult } from '../types';
import { SectionCard } from '../components/common/SectionCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { TimetableTable } from '../components/timetable/TimetableTable';

interface TimetablePageProps {
  date: string;
  entries: TimetableEntry[];
  validation: ValidationResult | null;
  loading: boolean;
  onRefresh: () => void;
  onViewEntry: (entry: TimetableEntry) => void;
  onReportIssue: (entry: TimetableEntry) => void;
  onOpenDisruption: () => void;
}

export const TimetablePage: React.FC<TimetablePageProps> = ({
  date,
  entries,
  validation,
  loading,
  onRefresh,
  onViewEntry,
  onReportIssue,
  onOpenDisruption,
}) => {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [facultyFilter, setFacultyFilter] = useState('all');
  const [roomFilter, setRoomFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const classes = useMemo(() => Array.from(new Set(entries.map((e) => e.class_name))).sort(), [entries]);
  const faculties = useMemo(() => Array.from(new Set(entries.map((e) => e.faculty_name))).sort(), [entries]);
  const rooms = useMemo(() => Array.from(new Set(entries.map((e) => e.room_name))).sort(), [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (classFilter !== 'all' && e.class_name !== classFilter) return false;
      if (facultyFilter !== 'all' && e.faculty_name !== facultyFilter) return false;
      if (roomFilter !== 'all' && e.room_name !== roomFilter) return false;
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (q) {
        const hay = `${e.class_name} ${e.subject_name} ${e.subject_code} ${e.faculty_name} ${e.room_name} ${e.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, search, classFilter, facultyFilter, roomFilter, statusFilter]);

  const resetFilters = () => {
    setSearch('');
    setClassFilter('all');
    setFacultyFilter('all');
    setRoomFilter('all');
    setStatusFilter('all');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-brand-maroon">
            Today&apos;s Timetable
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Official daily schedule for <span className="font-semibold text-gray-800">{date}</span> with persistent modification diffs and conflict validation.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={onRefresh} disabled={loading} className="rscoe-btn-ghost">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button type="button" onClick={onOpenDisruption} className="rscoe-btn-primary">
            <Sparkles className="w-4 h-4" />
            Report Disruption
          </button>
        </div>
      </div>

      {/* Validation Status Banner */}
      {validation && (
        <div
          className={`rounded-md border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm ${
            validation.valid
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-start gap-2">
            {validation.valid ? (
              <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-semibold">
                {validation.valid
                  ? 'Independent Validation Passed: Zero faculty, class, room, or lab-type conflicts.'
                  : `Validation Detected ${validation.conflicts.length} Active Conflict(s)`}
              </p>
              {!validation.valid && (
                <ul className="mt-1 list-disc pl-4 text-xs space-y-0.5">
                  {validation.conflicts.map((c, idx) => (
                    <li key={idx}>{c.message}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 shrink-0">
            <StatusBadge variant="scheduled" label="Scheduled" showIcon={false} />
            <StatusBadge variant="modified" label="Modified" showIcon={false} />
            <StatusBadge variant="conflict" label="Conflict" showIcon={false} />
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <SectionCard title="Filter & Search Timetable">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="sm:col-span-2 lg:col-span-2 relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="timetable-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subject, faculty, or room..."
              className="rscoe-input pl-9"
            />
          </div>
          <select
            aria-label="Filter by class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rscoe-input"
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Filter by faculty"
            value={facultyFilter}
            onChange={(e) => setFacultyFilter(e.target.value)}
            className="rscoe-input"
          >
            <option value="all">All Faculty</option>
            {faculties.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
          <select
            aria-label="Filter by room"
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            className="rscoe-input"
          >
            <option value="all">All Rooms &amp; Labs</option>
            {rooms.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rscoe-input"
          >
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="modified">Modified</option>
            <option value="conflict">Conflict</option>
          </select>
        </div>
        {(search || classFilter !== 'all' || facultyFilter !== 'all' || roomFilter !== 'all' || statusFilter !== 'all') && (
          <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
            <span>Showing {filtered.length} of {entries.length} scheduled sessions</span>
            <button type="button" onClick={resetFilters} className="font-semibold text-brand-maroon hover:underline">
              Clear all filters
            </button>
          </div>
        )}
      </SectionCard>

      {/* Main Timetable Table */}
      <SectionCard
        title="Daily Lecture & Laboratory Schedule"
        badge={`${filtered.length} ENTRIES`}
        bodyClassName="p-0"
      >
        <TimetableTable
          entries={filtered}
          onViewEntry={onViewEntry}
          onReportIssue={onReportIssue}
        />
      </SectionCard>
    </div>
  );
};
