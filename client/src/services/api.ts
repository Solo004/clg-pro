import type {
  DashboardData,
  HistoryRecord,
  NotificationRecord,
  ReschedulingPlan,
  ResourcesData,
  TimetableEntry,
  ValidationResult,
} from '../types';

const BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`) as Error & {
      status?: number;
      validation?: ValidationResult;
    };
    err.status = res.status;
    err.validation = data?.validation;
    throw err;
  }
  return data as T;
}

export function formatTime12(timeStr: string | null | undefined): string {
  if (!timeStr) return '—';
  if (timeStr === 'end_of_day') return 'End of Day';
  if (timeStr === 'start_of_day') return 'Start of Day';
  const [hStr, mStr] = timeStr.split(':');
  let h = Number(hStr);
  const m = Number(mStr || 0);
  const suffix = h >= 12 ? 'PM' : 'AM';
  if (h === 0) h = 12;
  else if (h > 12) h -= 12;
  return m === 0 ? `${h} ${suffix}` : `${h}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatSlot(start: string | null | undefined, end: string | null | undefined): string {
  if (!start || !end) return '—';
  return `${formatTime12(start)} – ${formatTime12(end)}`;
}

export const api = {
  getDashboard: () => request<DashboardData>('/api/dashboard'),

  getTimetable: (params?: { class?: string; faculty?: string; room?: string; status?: string; search?: string }) => {
    const q = new URLSearchParams();
    if (params?.class && params.class !== 'all') q.set('class', params.class);
    if (params?.faculty && params.faculty !== 'all') q.set('faculty', params.faculty);
    if (params?.room && params.room !== 'all') q.set('room', params.room);
    if (params?.status && params.status !== 'all') q.set('status', params.status);
    if (params?.search) q.set('search', params.search);
    const qs = q.toString();
    return request<{ date: string; entries: TimetableEntry[]; validation: ValidationResult }>(
      `/api/timetable${qs ? `?${qs}` : ''}`
    );
  },

  createTimetableEntry: (payload: {
    classId: number;
    subjectId: number;
    facultyId: number;
    roomId: number;
    startTime: string;
    endTime: string;
  }) =>
    request<{ message: string; entry: TimetableEntry }>('/api/timetable', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getHistory: () => request<{ history: HistoryRecord[] }>('/api/timetable/history'),

  resetDemo: () =>
    request<{ message: string; date: string; entries: TimetableEntry[] }>('/api/timetable/reset', {
      method: 'POST',
    }),

  analyzeDisruption: (message: string) =>
    request<ReschedulingPlan>('/api/disruptions/analyze', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  applyDisruptionPlan: (payload: {
    disruptionId: number;
    changes: Array<{
      timetableId: number;
      newFacultyId: number;
      newRoomId: number;
      newStartTime: string;
      newEndTime: string;
      actionType: 'faculty_change' | 'room_change' | 'time_shift';
      reason?: string;
    }>;
  }) =>
    request<{
      message: string;
      notifications: NotificationRecord[];
      updatedTimetable: TimetableEntry[];
      validation: ValidationResult;
    }>('/api/disruptions/apply', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  markDisruptionUnresolved: (payload: { disruptionId: number; timetableIds: number[]; note?: string }) =>
    request<{
      message: string;
      notifications: NotificationRecord[];
      updatedTimetable: TimetableEntry[];
    }>('/api/disruptions/unresolved', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getResources: () => request<ResourcesData>('/api/resources'),

  getNotifications: () => request<{ notifications: NotificationRecord[] }>('/api/notifications'),

  deleteNotification: (id: number) =>
    request<{ message: string }>(`/api/notifications/${id}`, {
      method: 'DELETE',
    }),
};
