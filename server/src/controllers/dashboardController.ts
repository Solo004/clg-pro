import type { Request, Response } from 'express';
import { getTodayDate } from '../config.js';
import { getDb } from '../db/database.js';
import { getAiStatus } from '../services/aiService.js';
import { getTimetableViews, validateTimetable } from '../services/schedulingEngine.js';

export function getDashboard(_req: Request, res: Response): void {
  const db = getDb();
  const today = getTodayDate();
  const timetable = getTimetableViews(db, today);

  const totalFaculty = (db.prepare('SELECT COUNT(*) as cnt FROM faculty WHERE is_active = 1').get() as { cnt: number }).cnt;
  const totalRooms = (db.prepare('SELECT COUNT(*) as cnt FROM rooms').get() as { cnt: number }).cnt;
  const totalLabs = (db.prepare("SELECT COUNT(*) as cnt FROM rooms WHERE type = 'laboratory'").get() as { cnt: number }).cnt;
  const totalClassrooms = (db.prepare("SELECT COUNT(*) as cnt FROM rooms WHERE type = 'classroom'").get() as { cnt: number }).cnt;

  // Faculty who are currently NOT blocked by an active all-day unavailability block
  const unavailableFacultyIds = new Set(
    (
      db
        .prepare(
          "SELECT DISTINCT resource_id FROM resource_availability WHERE resource_type = 'faculty' AND day_date = ? AND is_available = 0"
        )
        .all(today) as Array<{ resource_id: number }>
    ).map((r) => r.resource_id)
  );

  const availableFaculty = totalFaculty - unavailableFacultyIds.size;
  const affectedClasses = timetable.filter((t) => t.status === 'modified' || t.status === 'conflict').length;
  const unresolvedConflicts = timetable.filter((t) => t.status === 'conflict').length;
  const resolvedDisruptions = (
    db.prepare("SELECT COUNT(*) as cnt FROM disruptions WHERE status = 'resolved'").get() as { cnt: number }
  ).cnt;
  const totalDisruptions = (
    db.prepare("SELECT COUNT(*) as cnt FROM disruptions WHERE status IN ('resolved', 'unresolved')").get() as {
      cnt: number;
    }
  ).cnt;

  const recentChangesRaw = db
    .prepare(
      `
      SELECT h.*, d.raw_message
      FROM rescheduling_history h
      LEFT JOIN disruptions d ON d.id = h.disruption_id
      ORDER BY h.created_at DESC, h.id DESC
      LIMIT 6
    `
    )
    .all() as Array<Record<string, unknown>>;

  const recentChanges = recentChangesRaw.map((r) => ({
    id: r.id,
    disruption_id: r.disruption_id,
    timetable_id: r.timetable_id,
    action_type: r.action_type,
    previous_state: JSON.parse(String(r.previous_state_json || '{}')),
    new_state: JSON.parse(String(r.new_state_json || '{}')),
    reason: r.reason,
    applied_by: r.applied_by,
    created_at: r.created_at,
    raw_message: r.raw_message,
  }));

  const recentNotifications = db
    .prepare('SELECT * FROM notifications ORDER BY created_at DESC, id DESC LIMIT 5')
    .all();

  const faculties = db.prepare('SELECT * FROM faculty ORDER BY id ASC').all() as Array<{
    id: number;
    name: string;
    short_name: string;
    department: string;
    designation: string;
  }>;

  const facultyOverview = faculties.map((f) => {
    const windows = db
      .prepare(
        "SELECT start_time, end_time, is_available, note FROM resource_availability WHERE resource_type = 'faculty' AND resource_id = ? AND day_date = ? ORDER BY start_time ASC"
      )
      .all(f.id, today) as Array<{ start_time: string; end_time: string; is_available: number; note: string | null }>;
    const classesCount = timetable.filter((t) => t.faculty_id === f.id && t.status !== 'cancelled').length;
    const isBlocked = windows.some((w) => w.is_available === 0);
    return {
      id: f.id,
      name: f.name,
      shortName: f.short_name,
      designation: f.designation,
      classesToday: classesCount,
      freePeriods: windows.filter((w) => w.is_available === 1),
      unavailableBlocks: windows.filter((w) => w.is_available === 0),
      status: isBlocked ? 'partially_unavailable' : 'available',
    };
  });

  // Chart data: slot-wise load across 10-11, 11-12, 12-1
  const slots = [
    { key: '10:00', label: '10–11 AM', start: '10:00', end: '11:00' },
    { key: '11:00', label: '11–12 PM', start: '11:00', end: '12:00' },
    { key: '12:00', label: '12–1 PM', start: '12:00', end: '13:00' },
  ];

  const slotDistribution = slots.map((s) => {
    const active = timetable.filter((t) => t.start_time === s.start && t.status !== 'cancelled');
    const modified = active.filter((t) => t.status === 'modified').length;
    const conflicts = active.filter((t) => t.status === 'conflict').length;
    const scheduled = active.filter((t) => t.status === 'scheduled').length;
    return {
      slot: s.label,
      Scheduled: scheduled,
      Modified: modified,
      Conflict: conflicts,
      Total: active.length,
    };
  });

  const validation = validateTimetable(db, today, { requireDeclaredFreeForChanged: false });

  res.json({
    date: today,
    stats: {
      totalClassesToday: timetable.length,
      totalFaculty,
      availableFaculty,
      totalRooms,
      totalClassrooms,
      totalLabs,
      affectedClasses,
      unresolvedConflicts,
      resolvedDisruptions,
      totalDisruptions,
    },
    aiStatus: getAiStatus(),
    validation,
    timetable,
    recentChanges,
    recentNotifications,
    facultyOverview,
    slotDistribution,
  });
}
