import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';
import type {
  AffectedClassPlan,
  AiStatus,
  AppPage,
  NotificationRecord,
  ReplacementCandidate,
  ReschedulingPlan,
  TimetableEntry,
} from '../types';
import { SectionCard } from '../components/common/SectionCard';
import { AnalysisPlanView } from '../components/disruption/AnalysisPlanView';
import { DisruptionInputPanel } from '../components/disruption/DisruptionInputPanel';
import { NotificationCard } from '../components/notifications/NotificationCard';
import { TimetableTable } from '../components/timetable/TimetableTable';

interface DisruptionPageProps {
  initialMessage?: string;
  aiStatus?: AiStatus;
  onDataMutated: () => Promise<void>;
  onNavigate: (page: AppPage) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const DisruptionPage: React.FC<DisruptionPageProps> = ({
  initialMessage = '',
  aiStatus,
  onDataMutated,
  onNavigate,
  onToast,
}) => {
  const [message, setMessage] = useState(initialMessage);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<ReschedulingPlan | null>(null);
  const [selected, setSelected] = useState<Record<number, ReplacementCandidate>>({});
  const [applying, setApplying] = useState(false);
  const [appliedSuccess, setAppliedSuccess] = useState(false);
  const [updatedTimetable, setUpdatedTimetable] = useState<TimetableEntry[] | null>(null);
  const [generatedNotifications, setGeneratedNotifications] = useState<NotificationRecord[]>([]);

  const runAnalysis = async (overrideText?: string) => {
    const text = (overrideText ?? message).trim();
    if (!text) return;

    setLoading(true);
    setError(null);
    setAppliedSuccess(false);
    setUpdatedTimetable(null);
    setGeneratedNotifications([]);
    setSelected({});

    try {
      const result = await api.analyzeDisruption(text);
      setPlan(result);

      // Auto-select recommended same-slot options only (never auto-select time shifts without explicit click!)
      const defaults: Record<number, ReplacementCandidate> = {};
      for (const a of result.affectedClasses) {
        if (a.recommended) {
          defaults[a.entry.id] = a.recommended;
        }
      }
      setSelected(defaults);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to analyze disruption.';
      setError(msg);
      onToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialMessage) {
      setMessage(initialMessage);
      runAnalysis(initialMessage);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMessage]);

  const handleSelectCandidate = (timetableId: number, candidate: ReplacementCandidate) => {
    setSelected((prev) => ({
      ...prev,
      [timetableId]: candidate,
    }));
  };

  const handleApplySelected = async () => {
    if (!plan?.disruptionId) return;
    const chosen = Object.values(selected);
    if (chosen.length === 0) return;

    setApplying(true);
    setError(null);

    try {
      const res = await api.applyDisruptionPlan({
        disruptionId: plan.disruptionId,
        changes: chosen.map((c) => ({
          timetableId: c.timetableId,
          newFacultyId: c.newFacultyId,
          newRoomId: c.newRoomId,
          newStartTime: c.newStartTime,
          newEndTime: c.newEndTime,
          actionType:
            c.kind === 'same_slot_faculty'
              ? 'faculty_change'
              : c.kind === 'same_slot_room'
              ? 'room_change'
              : 'time_shift',
          reason: c.reason,
        })),
      });

      setAppliedSuccess(true);
      setUpdatedTimetable(res.updatedTimetable);
      setGeneratedNotifications(res.notifications);
      await onDataMutated();
      onToast('success', 'Timetable updated & validated! Student notification generated.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Validation rejected the update.';
      setError(msg);
      onToast('error', msg);
    } finally {
      setApplying(false);
    }
  };

  const handleFlagUnresolved = async (affected: AffectedClassPlan) => {
    if (!plan?.disruptionId) return;
    setApplying(true);
    setError(null);

    try {
      const res = await api.markDisruptionUnresolved({
        disruptionId: plan.disruptionId,
        timetableIds: [affected.entry.id],
        note: affected.summary,
      });

      setAppliedSuccess(true);
      setUpdatedTimetable(res.updatedTimetable);
      setGeneratedNotifications(res.notifications);
      await onDataMutated();
      onToast('info', 'Disruption recorded and class flagged as unresolved conflict.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to flag conflict.';
      setError(msg);
      onToast('error', msg);
    } finally {
      setApplying(false);
    }
  };

  const handleQuickClarify = (clarifiedText: string) => {
    setMessage(clarifiedText);
    runAnalysis(clarifiedText);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-brand-maroon">
          AI Disruption &amp; Rescheduling Center
        </h1>
        <p className="mt-1 text-sm text-gray-600">
          Report a disruption in everyday language. ClassRescue parses intent, checks the latest updated timetable, validates all conflicts deterministically, and generates student notices.
        </p>
      </div>

      <DisruptionInputPanel
        message={message}
        onChangeMessage={setMessage}
        onAnalyze={runAnalysis}
        loading={loading}
        error={error}
        aiStatus={aiStatus}
      />

      {plan && (
        <AnalysisPlanView
          plan={plan}
          selectedCandidates={selected}
          onSelectCandidate={handleSelectCandidate}
          onApplySelected={handleApplySelected}
          onFlagUnresolved={handleFlagUnresolved}
          applying={applying}
          appliedSuccess={appliedSuccess}
          onQuickClarify={handleQuickClarify}
        />
      )}

      {/* Updated Timetable + Student Notification Result */}
      {appliedSuccess && updatedTimetable && (
        <div className="space-y-5 animate-fade-in">
          <div className="rounded-md border border-emerald-300 bg-emerald-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-emerald-900">Timetable Saved to Database</h3>
                <p className="text-xs text-emerald-800 mt-0.5">
                  Changes are persisted in SQLite. You can now report a second disruption (e.g., &ldquo;Lab 2 computers are down today.&rdquo;) and earlier updates will remain preserved.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="inline-flex items-center gap-1.5 rounded-md border border-emerald-400 bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 shrink-0"
            >
              Open Full Timetable
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {generatedNotifications.length > 0 && (
            <SectionCard title="Generated Student Notification" badge="READY TO COPY">
              <div className="space-y-3">
                {generatedNotifications.map((n) => (
                  <NotificationCard key={n.id} notification={n} />
                ))}
              </div>
            </SectionCard>
          )}

          <SectionCard title="Updated Daily Timetable" bodyClassName="p-0">
            <TimetableTable entries={updatedTimetable} compact />
          </SectionCard>
        </div>
      )}
    </div>
  );
};
