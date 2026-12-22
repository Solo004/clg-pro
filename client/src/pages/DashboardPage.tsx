import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { formatSlot } from '../services/api';
import type { AppPage, DashboardData, TimetableEntry } from '../types';
import { SectionCard } from '../components/common/SectionCard';
import { StatCard } from '../components/common/StatCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { AvailabilityChart } from '../components/dashboard/AvailabilityChart';
import { TimetableTable } from '../components/timetable/TimetableTable';

interface DashboardPageProps {
  data: DashboardData | null;
  loading: boolean;
  onNavigate: (page: AppPage) => void;
  onQuickReport: (text: string) => void;
  onViewEntry: (entry: TimetableEntry) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  data,
  loading,
  onNavigate,
  onQuickReport,
  onViewEntry,
}) => {
  const [quickText, setQuickText] = useState('');

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 rounded-md border border-gray-200 bg-white animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-md border border-gray-200 bg-white animate-pulse" />
      </div>
    );
  }

  const { stats, validation } = data;

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickText.trim()) return;
    onQuickReport(quickText.trim());
    setQuickText('');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Intro */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-brand-maroon leading-tight">
            ClassRescue Coordinator Dashboard
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Smart timetable monitoring, AI disruption analysis, and conflict-verified rescheduling for{' '}
            <span className="font-semibold text-gray-800">{data.date}</span>.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge
            variant={validation.valid ? 'confirmed' : 'conflict'}
            label={validation.valid ? 'Timetable Valid · 0 Conflicts' : `${validation.conflicts.length} Conflict(s) Detected`}
          />
          <button
            type="button"
            onClick={() => onNavigate('disruption')}
            className="rscoe-btn-primary text-xs sm:text-sm"
          >
            <Sparkles className="w-4 h-4" />
            Report Disruption
          </button>
        </div>
      </div>

      {/* 6 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard
          label="Classes Scheduled Today"
          value={stats.totalClassesToday}
          subtitle="Active daily sessions (10 AM – 1 PM)"
          icon={<CalendarDays className="w-5 h-5" />}
          accent="blue"
          onClick={() => onNavigate('timetable')}
        />
        <StatCard
          label="Total Faculty Members"
          value={stats.totalFaculty}
          subtitle="Department of Computer Engineering"
          icon={<Users className="w-5 h-5" />}
          accent="maroon"
          onClick={() => onNavigate('resources')}
        />
        <StatCard
          label="Available Faculty"
          value={stats.availableFaculty}
          subtitle={
            stats.availableFaculty < stats.totalFaculty
              ? `${stats.totalFaculty - stats.availableFaculty} faculty with active unavailability`
              : 'No active leave disruptions'
          }
          icon={<UserCheck className="w-5 h-5" />}
          accent="green"
          onClick={() => onNavigate('resources')}
        />
        <StatCard
          label="Classrooms & Labs"
          value={stats.totalRooms}
          subtitle={`${stats.totalClassrooms} Classrooms · ${stats.totalLabs} Laboratories`}
          icon={<Building2 className="w-5 h-5" />}
          accent="maroon"
          onClick={() => onNavigate('resources')}
        />
        <StatCard
          label="Affected Classes"
          value={stats.affectedClasses}
          subtitle={
            stats.unresolvedConflicts > 0
              ? `${stats.unresolvedConflicts} unresolved conflict(s)`
              : 'Modified or flagged today'
          }
          icon={<AlertTriangle className="w-5 h-5" />}
          accent={stats.unresolvedConflicts > 0 ? 'red' : stats.affectedClasses > 0 ? 'amber' : 'blue'}
          onClick={() => onNavigate('timetable')}
        />
        <StatCard
          label="Resolved Disruptions"
          value={stats.resolvedDisruptions}
          subtitle={`${stats.totalDisruptions} total recorded disruption(s)`}
          icon={<CheckCircle2 className="w-5 h-5" />}
          accent="green"
          onClick={() => onNavigate('history')}
        />
      </div>

      {/* Quick Disruption Reporting + Slot Distribution Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <SectionCard
          title="Quick Disruption Reporting"
          badge="AI ENGINE"
          className="xl:col-span-5"
        >
          <form onSubmit={handleQuickSubmit} className="space-y-3">
            <p className="text-xs text-gray-600 leading-relaxed">
              Describe a sudden faculty leave, classroom issue, or lab outage in plain language to run conflict checks and generate verified replacement options.
            </p>
            <textarea
              id="quick-disruption-input"
              rows={3}
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder='e.g., "Patil sir is on leave after 11."'
              className="rscoe-input resize-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {['Patil sir is on leave after 11.', 'Lab 2 computers are down today.'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onQuickReport(s)}
                  className="rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-medium text-gray-700 hover:border-brand-maroon/40 hover:text-brand-maroon"
                >
                  {s}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={!quickText.trim()}
              className="w-full rscoe-btn-primary"
            >
              <Send className="w-4 h-4" />
              Analyze with ClassRescue
            </button>
          </form>
        </SectionCard>

        <SectionCard
          title="Hourly Timetable Distribution"
          className="xl:col-span-7"
          rightSlot={
            <span className="inline-flex items-center gap-1 text-[11px] text-white/90">
              <ShieldCheck className="w-3.5 h-3.5" />
              Live DB Status
            </span>
          }
        >
          <AvailabilityChart data={data.slotDistribution} />
        </SectionCard>
      </div>

      {/* Today's Timetable Overview */}
      <SectionCard
        title="Today's Timetable Overview"
        bodyClassName="p-0"
        rightSlot={
          <button
            type="button"
            onClick={() => onNavigate('timetable')}
            className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/25"
          >
            Full View
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        }
      >
        <TimetableTable entries={data.timetable} onViewEntry={onViewEntry} compact />
      </SectionCard>

      {/* Faculty Availability Overview + Recent Changes & Notifications */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <SectionCard title="Faculty Availability Overview" className="xl:col-span-6">
          <div className="space-y-2.5">
            {data.facultyOverview.map((f) => (
              <div
                key={f.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gray-200 bg-gray-50/70 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900">{f.name}</p>
                  <p className="text-xs text-gray-500">
                    Free:{' '}
                    {f.freePeriods.length > 0
                      ? f.freePeriods.map((w) => formatSlot(w.start_time, w.end_time)).join(', ')
                      : 'None declared'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-600 font-medium">{f.classesToday} class(es)</span>
                  <StatusBadge
                    variant={f.status === 'available' ? 'available' : 'unavailable'}
                    label={f.status === 'available' ? 'Available' : 'Partially Unavailable'}
                  />
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Recent Timetable Changes & Notices"
          className="xl:col-span-6"
          rightSlot={
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-white/90 hover:text-white underline-offset-2 hover:underline"
            >
              View All
            </button>
          }
        >
          {data.recentChanges.length === 0 ? (
            <div className="py-8 text-center text-sm text-gray-500">
              No timetable modifications yet. Use <strong>Quick Disruption Reporting</strong> to test a live disruption!
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.recentChanges.slice(0, 4).map((ch) => (
                <div key={ch.id} className="rounded-md border border-gray-200 bg-gray-50/60 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-gray-900">
                      {ch.previous_state.class_name} &middot; {ch.previous_state.subject_name}
                    </span>
                    <StatusBadge
                      variant={ch.action_type === 'flagged_conflict' ? 'conflict' : 'modified'}
                      label={ch.action_type.replace('_', ' ')}
                      showIcon={false}
                    />
                  </div>
                  <p className="text-gray-600">
                    {ch.previous_state.faculty_name} ({ch.previous_state.room_name}) &rarr;{' '}
                    <span className="font-semibold text-gray-900">
                      {ch.new_state.faculty_name} ({ch.new_state.room_name})
                    </span>
                  </p>
                  <p className="text-[11px] text-gray-500">{ch.reason}</p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
};
