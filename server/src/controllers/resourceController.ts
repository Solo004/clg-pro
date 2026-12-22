import type { Request, Response } from 'express';
import { getTodayDate } from '../config.js';
import { getDb } from '../db/database.js';
import { getTimetableViews } from '../services/schedulingEngine.js';

export function listResources(_req: Request, res: Response): void {
  const db = getDb();
  const today = getTodayDate();
  const timetable = getTimetableViews(db, today);

  const facultyRows = db.prepare('SELECT * FROM faculty ORDER BY id ASC').all() as Array<Record<string, unknown>>;
  const roomRows = db.prepare('SELECT * FROM rooms ORDER BY id ASC').all() as Array<Record<string, unknown>>;
  const classes = db.prepare('SELECT * FROM classes ORDER BY id ASC').all();
  const subjects = db.prepare('SELECT * FROM subjects ORDER BY id ASC').all();

  const faculty = facultyRows.map((f) => {
    const fid = Number(f.id);
    const windows = db
      .prepare(
        "SELECT id, start_time, end_time, is_available, note FROM resource_availability WHERE resource_type = 'faculty' AND resource_id = ? AND day_date = ? ORDER BY start_time ASC"
      )
      .all(fid, today) as Array<{ id: number; start_time: string; end_time: string; is_available: number; note: string | null }>;
    const assignments = timetable.filter((t) => t.faculty_id === fid && t.status !== 'cancelled');
    return {
      ...f,
      freePeriods: windows.filter((w) => w.is_available === 1),
      unavailableBlocks: windows.filter((w) => w.is_available === 0),
      assignments,
    };
  });

  const rooms = roomRows.map((r) => {
    const rid = Number(r.id);
    const windows = db
      .prepare(
        "SELECT id, start_time, end_time, is_available, note FROM resource_availability WHERE resource_type = 'room' AND resource_id = ? AND day_date = ? ORDER BY start_time ASC"
      )
      .all(rid, today) as Array<{ id: number; start_time: string; end_time: string; is_available: number; note: string | null }>;
    const assignments = timetable.filter((t) => t.room_id === rid && t.status !== 'cancelled');
    return {
      ...r,
      freePeriods: windows.filter((w) => w.is_available === 1),
      unavailableBlocks: windows.filter((w) => w.is_available === 0),
      assignments,
    };
  });

  res.json({ date: today, faculty, rooms, classes, subjects });
}
