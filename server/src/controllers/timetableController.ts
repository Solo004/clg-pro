import type { Request, Response } from 'express';
import { z } from 'zod';
import { getTodayDate } from '../config.js';
import { getDb } from '../db/database.js';
import { seedDatabase } from '../db/seed.js';
import { getTimetableViews, validateTimetable } from '../services/schedulingEngine.js';

const CreateEntrySchema = z.object({
  classId: z.number().int().positive(),
  subjectId: z.number().int().positive(),
  facultyId: z.number().int().positive(),
  roomId: z.number().int().positive(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  dayDate: z.string().optional(),
});

export function listTimetable(req: Request, res: Response): void {
  const db = getDb();
  const dayDate = typeof req.query.date === 'string' && req.query.date ? req.query.date : getTodayDate();
  const classFilter = typeof req.query.class === 'string' ? req.query.class.trim().toLowerCase() : '';
  const facultyFilter = typeof req.query.faculty === 'string' ? req.query.faculty.trim().toLowerCase() : '';
  const roomFilter = typeof req.query.room === 'string' ? req.query.room.trim().toLowerCase() : '';
  const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

  let entries = getTimetableViews(db, dayDate);

  if (classFilter && classFilter !== 'all') {
    entries = entries.filter((e) => e.class_name.toLowerCase() === classFilter);
  }
  if (facultyFilter && facultyFilter !== 'all') {
    entries = entries.filter(
      (e) => e.faculty_name.toLowerCase().includes(facultyFilter) || e.faculty_short_name.toLowerCase() === facultyFilter
    );
  }
  if (roomFilter && roomFilter !== 'all') {
    entries = entries.filter((e) => e.room_name.toLowerCase().includes(roomFilter));
  }
  if (statusFilter && statusFilter !== 'all') {
    entries = entries.filter((e) => e.status.toLowerCase() === statusFilter);
  }
  if (search) {
    entries = entries.filter((e) =>
      [e.class_name, e.subject_name, e.subject_code, e.faculty_name, e.room_name, e.status, e.start_time, e.end_time]
        .join(' ')
        .toLowerCase()
        .includes(search)
    );
  }

  const validation = validateTimetable(db, dayDate, { requireDeclaredFreeForChanged: false });

  res.json({
    date: dayDate,
    entries,
    validation,
  });
}

export function createTimetableEntry(req: Request, res: Response): void {
  const parsed = CreateEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid timetable entry payload.', details: parsed.error.flatten() });
    return;
  }

  const db = getDb();
  const data = parsed.data;
  const dayDate = data.dayDate || getTodayDate();

  if (data.startTime >= data.endTime) {
    res.status(400).json({ error: 'End time must be after start time.' });
    return;
  }

  // Insert tentatively inside a transaction and reject on ANY conflict
  try {
    const insertedId = db.transaction(() => {
      const info = db
        .prepare(
          `
          INSERT INTO timetable (class_id, subject_id, faculty_id, room_id, day_date, start_time, end_time, status)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'scheduled')
        `
        )
        .run(data.classId, data.subjectId, data.facultyId, data.roomId, dayDate, data.startTime, data.endTime);

      const newId = Number(info.lastInsertRowid);
      const validation = validateTimetable(db, dayDate, { requireDeclaredFreeForChanged: false });
      if (!validation.valid) {
        const conflictErr = new Error('CONFLICT');
        (conflictErr as Error & { validation?: unknown }).validation = validation;
        throw conflictErr;
      }
      return newId;
    })();

    const entry = getTimetableViews(db, dayDate).find((e) => e.id === insertedId);
    res.status(201).json({ message: 'Timetable entry created and validated.', entry });
  } catch (err) {
    const e = err as Error & { validation?: { conflicts?: Array<{ message: string }> } };
    if (e.message === 'CONFLICT') {
      res.status(409).json({
        error: 'Cannot schedule class due to timetable conflict(s).',
        validation: e.validation,
      });
      return;
    }
    res.status(500).json({ error: 'Failed to create timetable entry.', details: e.message });
  }
}

export function getTimetableHistory(_req: Request, res: Response): void {
  const db = getDb();
  const rows = db
    .prepare(
      `
      SELECT h.*, d.raw_message, d.ai_source, d.reason AS disruption_reason
      FROM rescheduling_history h
      LEFT JOIN disruptions d ON d.id = h.disruption_id
      ORDER BY h.created_at DESC, h.id DESC
    `
    )
    .all() as Array<Record<string, unknown>>;

  const history = rows.map((r) => ({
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
    ai_source: r.ai_source,
  }));

  res.json({ history });
}

export function resetTimetableDemo(_req: Request, res: Response): void {
  const db = getDb();
  seedDatabase(db, true);
  const today = getTodayDate();
  res.json({
    message: 'Database reset to the initial AIgnite 2026 sample timetable.',
    date: today,
    entries: getTimetableViews(db, today),
  });
}
