import React from 'react';
import { ArrowRight, Eye, Sparkles } from 'lucide-react';
import { formatSlot } from '../../services/api';
import type { TimetableEntry } from '../../types';
import { StatusBadge } from '../common/StatusBadge';

interface TimetableTableProps {
  entries: TimetableEntry[];
  onViewEntry?: (entry: TimetableEntry) => void;
  onReportIssue?: (entry: TimetableEntry) => void;
  compact?: boolean;
  emptyMessage?: string;
}

export const TimetableTable: React.FC<TimetableTableProps> = ({
  entries,
  onViewEntry,
  onReportIssue,
  compact = false,
  emptyMessage = 'No timetable entries match your filters.',
}) => {
  if (entries.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-gray-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-gray-200 bg-gray-50 text-[11px] font-semibold uppercase tracking-wider text-gray-600">
            <th className="py-2.5 px-4 whitespace-nowrap">Time</th>
            <th className="py-2.5 px-4 whitespace-nowrap">Class</th>
            <th className="py-2.5 px-4 whitespace-nowrap">Subject</th>
            <th className="py-2.5 px-4 whitespace-nowrap">Faculty</th>
            <th className="py-2.5 px-4 whitespace-nowrap">Room</th>
            <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
            {!compact && <th className="py-2.5 px-4 text-right whitespace-nowrap">Actions</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {entries.map((entry) => {
            const isModified = entry.status === 'modified';
            const isConflict = entry.status === 'conflict';
            const timeChanged =
              isModified &&
              entry.original_start_time &&
              (entry.original_start_time !== entry.start_time || entry.original_end_time !== entry.end_time);
            const facChanged =
              isModified && entry.original_faculty_name && entry.original_faculty_name !== entry.faculty_name;
            const roomChanged =
              isModified && entry.original_room_name && entry.original_room_name !== entry.room_name;

            const rowBg = isConflict
              ? 'bg-red-50/50 hover:bg-red-50/80'
              : isModified
              ? 'bg-amber-50/45 hover:bg-amber-50/80'
              : 'bg-white hover:bg-gray-50';

            return (
              <tr key={entry.id} className={rowBg}>
                <td className="py-3 px-4 whitespace-nowrap align-top">
                  <div className="font-semibold text-gray-900">
                    {formatSlot(entry.start_time, entry.end_time)}
                  </div>
                  {timeChanged && (
                    <div className="mt-0.5 flex items-center gap-1 text-[11px] text-amber-800">
                      <span className="line-through text-gray-400">
                        {formatSlot(entry.original_start_time, entry.original_end_time)}
                      </span>
                      <ArrowRight className="w-3 h-3" />
                      <span className="font-medium">Shifted</span>
                    </div>
                  )}
                </td>

                <td className="py-3 px-4 whitespace-nowrap align-top">
                  <span className="inline-flex items-center rounded-md bg-gray-100 border border-gray-200 px-2 py-0.5 text-xs font-semibold text-gray-800">
                    {entry.class_name}
                  </span>
                </td>

                <td className="py-3 px-4 align-top">
                  <div className="font-semibold text-gray-900">{entry.subject_name}</div>
                  <div className="text-[11px] text-gray-500">
                    {entry.subject_code} &middot;{' '}
                    <span className={entry.subject_type === 'lab' ? 'text-brand-maroon font-medium' : ''}>
                      {entry.subject_type === 'lab' ? 'Laboratory' : 'Lecture'}
                    </span>
                  </div>
                </td>

                <td className="py-3 px-4 whitespace-nowrap align-top">
                  <div className={`font-medium ${facChanged ? 'text-amber-900 font-semibold' : 'text-gray-800'}`}>
                    {entry.faculty_name}
                  </div>
                  {facChanged && (
                    <div className="mt-0.5 text-[11px] text-gray-500">
                      Was: <span className="line-through">{entry.original_faculty_name}</span>
                    </div>
                  )}
                </td>

                <td className="py-3 px-4 whitespace-nowrap align-top">
                  <div className={`font-medium ${roomChanged ? 'text-amber-900 font-semibold' : 'text-gray-800'}`}>
                    {entry.room_name}
                  </div>
                  <div className="text-[11px] text-gray-500 capitalize">
                    {roomChanged ? (
                      <>
                        Was: <span className="line-through">{entry.original_room_name}</span>
                      </>
                    ) : (
                      entry.room_type
                    )}
                  </div>
                </td>

                <td className="py-3 px-4 whitespace-nowrap align-top">
                  <StatusBadge variant={entry.status} />
                </td>

                {!compact && (
                  <td className="py-3 px-4 whitespace-nowrap text-right align-top">
                    <div className="inline-flex items-center gap-1.5">
                      {onViewEntry && (
                        <button
                          type="button"
                          onClick={() => onViewEntry(entry)}
                          className="rscoe-btn-ghost text-xs py-1 px-2.5"
                          title="Inspect details and original vs updated diff"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Details
                        </button>
                      )}
                      {onReportIssue && (
                        <button
                          type="button"
                          onClick={() => onReportIssue(entry)}
                          className="inline-flex items-center gap-1 rounded-md border border-brand-maroon/30 bg-brand-maroon/5 px-2.5 py-1 text-xs font-medium text-brand-maroon hover:bg-brand-maroon/10"
                          title="Report disruption affecting this lecture"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Report
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
