import React from 'react';
import { ArrowRight, Clock, History as HistoryIcon } from 'lucide-react';
import { formatSlot } from '../services/api';
import type { HistoryRecord } from '../types';
import { SectionCard } from '../components/common/SectionCard';
import { StatusBadge } from '../components/common/StatusBadge';

interface HistoryPageProps {
  history: HistoryRecord[];
  loading: boolean;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ history, loading }) => {
  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-brand-maroon">
          Rescheduling Change History
        </h1>
        <p className="mt-1 text-sm text-gray-600">
          Complete persistent audit log showing original versus updated lecture details for every resolved and flagged disruption.
        </p>
      </div>

      <SectionCard title="Audit Log & Modification History" badge={`${history.length} RECORD${history.length === 1 ? '' : 'S'}`}>
        {loading ? (
          <div className="py-10 text-center text-sm text-gray-500">Loading change history...</div>
        ) : history.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <HistoryIcon className="w-8 h-8 mx-auto text-gray-300" />
            <p className="text-sm font-semibold text-gray-700">No timetable modifications recorded yet</p>
            <p className="text-xs text-gray-500">
              Apply a rescheduling suggestion in the AI Disruption Center to build a persistent history.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {history.map((rec) => {
              const prev = rec.previous_state;
              const next = rec.new_state;
              const isConflict = rec.action_type === 'flagged_conflict';
              return (
                <div
                  key={rec.id}
                  className={`rounded-md border p-4 space-y-2.5 ${
                    isConflict ? 'border-red-200 bg-red-50/40' : 'border-amber-200 bg-amber-50/30'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-gray-900">
                        {prev.class_name} &middot; {prev.subject_name}
                      </span>
                      <StatusBadge
                        variant={isConflict ? 'conflict' : 'modified'}
                        label={rec.action_type.replace(/_/g, ' ')}
                      />
                      {rec.ai_source && (
                        <StatusBadge
                          variant={rec.ai_source === 'gemini' ? 'available' : 'neutral'}
                          label={rec.ai_source === 'gemini' ? 'Gemini AI' : 'Fallback Parser'}
                          showIcon={false}
                        />
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-gray-500">
                      <Clock className="w-3.5 h-3.5" />
                      {rec.created_at}
                    </span>
                  </div>

                  {rec.raw_message && (
                    <p className="text-xs text-gray-600 italic">
                      Reported: &ldquo;{rec.raw_message}&rdquo;
                    </p>
                  )}

                  <div className="rounded-md border border-gray-200 bg-white px-3.5 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                    <div className="text-gray-600">
                      <span className="font-semibold text-gray-500 uppercase text-[10px] mr-1">Before:</span>
                      {formatSlot(prev.start_time, prev.end_time)} &middot; {prev.faculty_name} &middot; {prev.room_name}
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-brand-maroon shrink-0" />
                    <div className="font-semibold text-gray-900">
                      <span className="font-semibold text-brand-maroon uppercase text-[10px] mr-1">After:</span>
                      {formatSlot(next.start_time, next.end_time)} &middot; {next.faculty_name} &middot; {next.room_name}
                    </div>
                  </div>

                  <p className="text-xs text-gray-700 leading-relaxed">
                    <strong className="text-gray-800">Reason:</strong> {rec.reason}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
};
