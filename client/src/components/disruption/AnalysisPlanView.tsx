import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { formatSlot, formatTime12 } from '../../services/api';
import type { AffectedClassPlan, ReplacementCandidate, ReschedulingPlan } from '../../types';
import { SectionCard } from '../common/SectionCard';
import { StatusBadge } from '../common/StatusBadge';

interface AnalysisPlanViewProps {
  plan: ReschedulingPlan;
  selectedCandidates: Record<number, ReplacementCandidate>;
  onSelectCandidate: (timetableId: number, candidate: ReplacementCandidate) => void;
  onApplySelected: () => void;
  onFlagUnresolved: (affected: AffectedClassPlan) => void;
  applying: boolean;
  appliedSuccess: boolean;
  onQuickClarify: (text: string) => void;
}

export const AnalysisPlanView: React.FC<AnalysisPlanViewProps> = ({
  plan,
  selectedCandidates,
  onSelectCandidate,
  onApplySelected,
  onFlagUnresolved,
  applying,
  appliedSuccess,
  onQuickClarify,
}) => {
  const { parsed, affectedClasses } = plan;

  const selectedList = Object.values(selectedCandidates);
  const canApply = selectedList.length > 0 && !appliedSuccess && !applying;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* 1. Detected Problem + AI/Fallback Transparency */}
      <SectionCard
        title="1. Detected Problem"
        badge={parsed.aiSource === 'gemini' ? 'GEMINI AI' : 'FALLBACK PARSER'}
        rightSlot={
          plan.preservedChangesCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-white">
              <ShieldCheck className="w-3.5 h-3.5" />
              {plan.preservedChangesCount} Prior Change(s) Preserved
            </span>
          ) : null
        }
      >
        <div className="space-y-4">
          <div
            className={`rounded-md border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
              parsed.aiSource === 'gemini'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>Parser Source:</strong>{' '}
              {parsed.aiNotice ||
                (parsed.aiSource === 'gemini'
                  ? 'Parsed by Gemini API and independently validated by the deterministic scheduling engine.'
                  : 'Parsed by ClassRescue deterministic fallback parser.')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-md border border-gray-200 bg-gray-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Resource</p>
              <p className="mt-1 text-sm font-bold text-gray-900">
                {plan.detectedResource?.name || parsed.resource || 'Not detected'}
              </p>
            </div>
            <div className="rounded-md border border-gray-200 bg-gray-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Resource Type</p>
              <p className="mt-1 text-sm font-bold text-gray-900 capitalize">
                {plan.detectedResource?.type || parsed.resourceType || 'Unknown'}
              </p>
            </div>
            <div className="rounded-md border border-gray-200 bg-gray-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Unavailable Window</p>
              <p className="mt-1 text-sm font-bold text-gray-900">
                {parsed.unavailableFrom
                  ? `${formatTime12(parsed.unavailableFrom)} – ${formatTime12(parsed.unavailableUntil || 'end_of_day')}`
                  : 'Missing'}
              </p>
            </div>
            <div className="rounded-md border border-gray-200 bg-gray-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Reason</p>
              <p className="mt-1 text-sm font-bold text-gray-900">{parsed.reason || 'Unavailable'}</p>
            </div>
          </div>

          {/* Structured JSON Preview */}
          <details className="rounded-md border border-gray-200 bg-gray-50">
            <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-gray-700 hover:text-brand-maroon">
              View Structured JSON Output
            </summary>
            <pre className="border-t border-gray-200 bg-white p-3 text-xs font-mono text-gray-700 overflow-x-auto">
              {JSON.stringify(
                {
                  resource: parsed.resource,
                  resourceType: parsed.resourceType,
                  unavailableFrom: parsed.unavailableFrom,
                  unavailableUntil: parsed.unavailableUntil,
                  reason: parsed.reason,
                  affectedClasses: parsed.affectedClasses,
                  aiSource: parsed.aiSource,
                },
                null,
                2
              )}
            </pre>
          </details>

          {/* Clarification Needed State */}
          {plan.overallStatus === 'clarification_needed' && (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <HelpCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-amber-900">Clarification Required Before Scheduling</h3>
                  <p className="mt-1 text-sm text-amber-900/90">{plan.explanation}</p>
                </div>
              </div>
              {parsed.resource && !parsed.unavailableFrom && (
                <div className="flex flex-wrap gap-2 pl-7">
                  <button
                    type="button"
                    onClick={() => onQuickClarify(`${parsed.resource} is unavailable today.`)}
                    className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    Whole day today
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickClarify(`${parsed.resource} is on leave after 11 AM.`)}
                    className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    After 11 AM
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickClarify(`${parsed.resource} is unavailable from 12 to 1.`)}
                    className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    12 PM to 1 PM
                  </button>
                </div>
              )}
            </div>
          )}

          {/* No classes affected */}
          {plan.overallStatus === 'no_classes_affected' && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-emerald-900">{plan.headline}</h3>
                <p className="mt-0.5 text-sm text-emerald-800">{plan.explanation}</p>
              </div>
            </div>
          )}
        </div>
      </SectionCard>

      {/* 2. Affected Classes & Replacement Suggestions */}
      {affectedClasses.map((affected) => {
        const chosen = selectedCandidates[affected.entry.id];

        return (
          <SectionCard
            key={affected.entry.id}
            title={`2. Affected Class · ${affected.entry.class_name} ${affected.entry.subject_name} (${formatSlot(
              affected.entry.start_time,
              affected.entry.end_time
            )})`}
            rightSlot={
              <StatusBadge
                variant={affected.canRescheduleSameSlot ? 'available' : 'conflict'}
                label={affected.canRescheduleSameSlot ? 'Replacement Ready' : 'No Same-Slot Room'}
              />
            }
          >
            <div className="space-y-5">
              {/* Current lecture info */}
              <div className="rounded-md border border-gray-200 bg-gray-50 p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-gray-900">
                      {affected.entry.class_name} &middot; {affected.entry.subject_name}
                    </span>
                    <StatusBadge
                      variant={affected.entry.subject_type === 'lab' ? 'mustard' : 'scheduled'}
                      label={affected.entry.subject_type === 'lab' ? 'Lab Required' : 'Lecture'}
                      showIcon={false}
                    />
                  </div>
                  <p className="text-xs text-gray-600">
                    Current: {formatSlot(affected.entry.start_time, affected.entry.end_time)} &middot;{' '}
                    {affected.entry.faculty_name} &middot; {affected.entry.room_name}
                  </p>
                </div>
                <p className="text-xs text-gray-700 max-w-md">{affected.summary}</p>
              </div>

              {/* 3A. Same-Slot Valid Candidates */}
              {affected.sameSlotOptions.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                    3. Validated Same-Slot Replacement Suggestions
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {affected.sameSlotOptions.map((cand) => {
                      const isSelected = chosen?.id === cand.id;
                      const labelName =
                        cand.kind === 'same_slot_faculty' ? cand.newFacultyName : cand.newRoomName;
                      return (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => onSelectCandidate(affected.entry.id, cand)}
                          disabled={appliedSuccess}
                          className={`text-left rounded-md border p-4 space-y-2.5 ${
                            isSelected
                              ? 'border-brand-maroon bg-brand-maroon/[0.04] ring-1 ring-brand-maroon'
                              : 'border-gray-200 bg-white hover:border-brand-maroon/50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-bold text-gray-900">{labelName}</span>
                                {cand.isRecommended && (
                                  <StatusBadge variant="mustard" label="Recommended" showIcon={false} />
                                )}
                              </div>
                              <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" />
                                Free: {cand.availabilityWindow}
                              </p>
                            </div>
                            <StatusBadge variant="confirmed" label="Validated" />
                          </div>

                          <p className="text-xs text-gray-700 leading-relaxed">{cand.reason}</p>

                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                              ✓ No Faculty Conflict
                            </span>
                            <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                              ✓ No Class Conflict
                            </span>
                            <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                              ✓ No Room Conflict
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3B. No Same-Slot Solution Explicit Alert */}
              {!affected.canRescheduleSameSlot && (
                <div className="rounded-md border border-red-200 bg-red-50 p-4 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-bold text-red-900">
                        Cannot Currently Be Rescheduled in {formatSlot(affected.entry.start_time, affected.entry.end_time)}
                      </h4>
                      <p className="mt-1 text-xs text-red-800 leading-relaxed">
                        ClassRescue strictly refuses to invent availability or assign a non-lab classroom to a laboratory session. See rejected resources below for exact reasons.
                      </p>
                    </div>
                  </div>
                  <div className="pl-7">
                    <button
                      id={`flag-unresolved-${affected.entry.id}`}
                      type="button"
                      disabled={appliedSuccess || applying}
                      onClick={() => onFlagUnresolved(affected)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Keep Unresolved &amp; Flag Conflict in Timetable
                    </button>
                  </div>
                </div>
              )}

              {/* 3C. Optional Time-Shift Alternative (when no same-slot option exists) */}
              {affected.hasTimeShiftAlternative && affected.timeShiftOptions.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                      Optional Time-Slot Shift Alternative (Coordinator Review)
                    </h4>
                    <StatusBadge variant="modified" label="Changes Time Slot" showIcon={false} />
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    {affected.timeShiftOptions.map((cand) => {
                      const isSelected = chosen?.id === cand.id;
                      return (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => onSelectCandidate(affected.entry.id, cand)}
                          disabled={appliedSuccess}
                          className={`text-left rounded-md border p-4 space-y-2 ${
                            isSelected
                              ? 'border-brand-maroon bg-brand-maroon/[0.04] ring-1 ring-brand-maroon'
                              : 'border-amber-300 bg-amber-50/40 hover:border-brand-maroon/60'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 flex-wrap text-sm font-bold text-gray-900">
                              <span className="line-through text-gray-400">
                                {formatSlot(affected.entry.start_time, affected.entry.end_time)} ({affected.entry.room_name})
                              </span>
                              <ArrowRight className="w-4 h-4 text-brand-maroon" />
                              <span className="text-brand-maroon">
                                {formatSlot(cand.newStartTime, cand.newEndTime)} ({cand.newRoomName})
                              </span>
                            </div>
                            <StatusBadge variant="confirmed" label="All 3 Checks Pass" />
                          </div>
                          <p className="text-xs text-gray-700 leading-relaxed">{cand.reason}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Rejected Resources Transparency Table */}
              {affected.rejectedOptions.length > 0 && (
                <div className="border-t border-gray-100 pt-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2">
                    Resources Checked &amp; Rejected by Constraint Engine
                  </p>
                  <div className="overflow-x-auto rounded-md border border-gray-200">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase text-[10px] tracking-wider">
                        <tr>
                          <th className="py-2 px-3">Resource</th>
                          <th className="py-2 px-3">Type</th>
                          <th className="py-2 px-3">Declared Free Period</th>
                          <th className="py-2 px-3">Reason Rejected</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 bg-white">
                        {affected.rejectedOptions.map((rej) => (
                          <tr key={rej.name}>
                            <td className="py-2 px-3 font-semibold text-gray-800 whitespace-nowrap">{rej.name}</td>
                            <td className="py-2 px-3 capitalize text-gray-600 whitespace-nowrap">{rej.type}</td>
                            <td className="py-2 px-3 text-gray-600 whitespace-nowrap">{rej.declaredFreeWindow}</td>
                            <td className="py-2 px-3 text-red-700">{rej.reason}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </SectionCard>
        );
      })}

      {/* 4. Confirm & Apply Action Bar */}
      {affectedClasses.length > 0 && selectedList.length > 0 && (
        <SectionCard title="4. Confirm & Apply Changes" badge="VALIDATED">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-gray-900">
                Ready to update {selectedList.length} timetable entr{selectedList.length > 1 ? 'ies' : 'y'}
              </p>
              <p className="text-xs text-gray-600">
                The backend will re-verify all faculty, class, room, room-type, and availability constraints inside an atomic SQLite transaction before committing and generating student notifications.
              </p>
            </div>
            <button
              id="apply-changes-btn"
              type="button"
              onClick={onApplySelected}
              disabled={!canApply}
              className="rscoe-btn-primary shrink-0 px-6 py-2.5"
            >
              {applying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Validating &amp; Applying...
                </>
              ) : appliedSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Applied to Timetable
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Apply Changes
                </>
              )}
            </button>
          </div>
        </SectionCard>
      )}
    </div>
  );
};
