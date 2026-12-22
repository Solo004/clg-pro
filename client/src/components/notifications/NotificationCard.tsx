import React, { useState } from 'react';
import { Bell, Check, Copy, Trash2 } from 'lucide-react';
import type { NotificationRecord } from '../../types';

interface NotificationCardProps {
  notification: NotificationRecord;
  onDelete?: (id: number) => void;
}

export const NotificationCard: React.FC<NotificationCardProps> = ({ notification, onDelete }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(notification.message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = notification.message;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="rounded-md border border-gray-200 bg-white p-4 shadow-sm space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-md bg-brand-maroon/10 border border-brand-maroon/20 text-brand-maroon flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-gray-900 truncate">
              {notification.affected_class} &middot; {notification.subject}
            </p>
            <p className="text-xs text-gray-500">
              Original: {notification.original_time} &middot; Updated: {notification.new_time}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium ${
              copied
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                : 'bg-white border-brand-maroon text-brand-maroon hover:bg-brand-maroon/5'
            }`}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Notification'}
          </button>
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(notification.id)}
              className="rounded-md border border-gray-200 p-1.5 text-gray-400 hover:bg-red-50 hover:border-red-200 hover:text-red-600"
              title="Delete notification"
              aria-label="Delete notification"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="rounded-md border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-sm text-gray-900 leading-relaxed">
        {notification.message}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
        <span>
          <strong className="text-gray-700">Faculty:</strong> {notification.new_faculty}
        </span>
        <span>
          <strong className="text-gray-700">Room:</strong> {notification.new_room}
        </span>
      </div>
    </div>
  );
};
