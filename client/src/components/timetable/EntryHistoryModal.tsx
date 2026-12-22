import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { formatSlot } from '../../services/api';
import type { TimetableEntry } from '../../types';
import { Modal } from '../common/Modal';
import { StatusBadge } from '../common/StatusBadge';

interface EntryHistoryModalProps {
  entry: TimetableEntry | null;
  onClose: () => void;
  onReportIssue: (entry: TimetableEntry) => void;
}

export const EntryHistoryModal: React.FC<EntryHistoryModalProps> = ({
  entry,
  onClose,
  onReportIssue,
}) => {
  if (!entry) return null;

  const hasChanges = entry.status === 'modified' && (
    entry.original_faculty_name || entry.original_room_name || entry.original_start_time
  );

  return (
    <Modal
      open={Boolean(entry)}
      title={`${entry.class_name} · ${entry.subject_name}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="rscoe-btn-ghost">
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onReportIssue(entry);
            }}
            className="rscoe-btn-primary"
          >
            <Sparkles className="w-4 h-4" />
            Report Disruption
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wide font-semibold text-gray-500">
              {entry.subject_code} &middot; {entry.subject_type === 'lab' ? 'Laboratory Session' : 'Theory Lecture'}
            </p>
            <p className="text-lg font-bold text-gray-900 mt-0.5">
              {formatSlot(entry.start_time, entry.end_time)}
            </p>
          </div>
          <StatusBadge variant={entry.status} />
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-md border border-gray-200 bg-gray-50 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Faculty</p>
            <p className="mt-1 font-semibold text-gray-900">{entry.faculty_name}</p>
          </div>
          <div className="rounded-md border border-gray-200 bg-gray-50 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Room / Lab</p>
            <p className="mt-1 font-semibold text-gray-900">
              {entry.room_name} <span className="text-xs font-normal text-gray-500 capitalize">({entry.room_type})</span>
            </p>
          </div>
        </div>

        {hasChanges && (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-3.5 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-900">
              Original vs Updated Comparison
            </p>
            <div className="space-y-1.5 text-xs text-gray-800">
              <div className="flex items-center gap-2">
                <span className="w-16 font-semibold text-gray-600">Time:</span>
                <span className={entry.original_start_time !== entry.start_time ? 'line-through text-gray-500' : ''}>
                  {formatSlot(entry.original_start_time ?? entry.start_time, entry.original_end_time ?? entry.end_time)}
                </span>
                {entry.original_start_time !== entry.start_time && (
                  <>
                    <ArrowRight className="w-3.5 h-3.5 text-amber-700" />
                    <span className="font-semibold text-amber-900">{formatSlot(entry.start_time, entry.end_time)}</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="w-16 font-semibold text-gray-600">Faculty:</span>
                <span className={entry.original_faculty_name !== entry.faculty_name ? 'line-through text-gray-500' : ''}>
                  {entry.original_faculty_name ?? entry.faculty_name}
                </span>
                {entry.original_faculty_name !== entry.faculty_name && (
                  <>
                    <ArrowRight className="w-3.5 h-3.5 text-amber-700" />
                    <span className="font-semibold text-amber-900">{entry.faculty_name}</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="w-16 font-semibold text-gray-600">Room:</span>
                <span className={entry.original_room_name !== entry.room_name ? 'line-through text-gray-500' : ''}>
                  {entry.original_room_name ?? entry.room_name}
                </span>
                {entry.original_room_name !== entry.room_name && (
                  <>
                    <ArrowRight className="w-3.5 h-3.5 text-amber-700" />
                    <span className="font-semibold text-amber-900">{entry.room_name}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {entry.status === 'conflict' && (
          <div className="rounded-md border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
            This session is currently flagged with an unresolved disruption conflict. Use the AI Disruption Center to review available alternatives.
          </div>
        )}
      </div>
    </Modal>
  );
};
