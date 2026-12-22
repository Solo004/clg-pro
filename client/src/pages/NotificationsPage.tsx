import React from 'react';
import { Bell } from 'lucide-react';
import type { NotificationRecord } from '../types';
import { SectionCard } from '../components/common/SectionCard';
import { NotificationCard } from '../components/notifications/NotificationCard';

interface NotificationsPageProps {
  notifications: NotificationRecord[];
  loading: boolean;
  onDelete: (id: number) => void;
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({
  notifications,
  loading,
  onDelete,
}) => {
  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-brand-maroon">
          Student Notification Generator
        </h1>
        <p className="mt-1 text-sm text-gray-600">
          Short, official department notices generated automatically after each timetable update. Ready to copy and share with student groups.
        </p>
      </div>

      <SectionCard
        title="Generated Notices"
        badge={`${notifications.length} NOTICE${notifications.length === 1 ? '' : 'S'}`}
      >
        {loading ? (
          <div className="py-10 text-center text-sm text-gray-500">Loading notifications...</div>
        ) : notifications.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Bell className="w-8 h-8 mx-auto text-gray-300" />
            <p className="text-sm font-semibold text-gray-700">No student notifications generated yet</p>
            <p className="text-xs text-gray-500">
              Resolve or flag a disruption in the AI Disruption Center to automatically generate a notice here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <NotificationCard key={n.id} notification={n} onDelete={onDelete} />
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
};
