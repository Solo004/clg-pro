import type { Request, Response } from 'express';
import { z } from 'zod';
import { getTodayDate } from '../config.js';
import { getDb } from '../db/database.js';
import { parseDisruptionMessage } from '../services/aiService.js';
import { buildStudentNotification } from '../services/notificationService.js';
import {
  formatSlotDisplay,
  generateReschedulingPlan,
  getTimetableViews,
  validateTimetable,
} from '../services/schedulingEngine.js';
import type { ResourceType } from '../types/index.js';

const AnalyzeSchema = z.object({
  message: z.string().min(1, 'Please enter a disruption description.').max(600),
});

const ApplyChangeItemSchema = z.object({
  timetableId: z.number().int().positive(),
  newFacultyId: z.number().int().positive(),
  newRoomId: z.number().int().positive(),
  newStartTime: z.string().regex(/^\d{2}:\d{2}$/),
  newEndTime: z.string().regex(/^\d{2}:\d{2}$/),
  actionType: z.enum(['faculty_change', 'room_change', 'time_shift']),
  reason: z.string().optional(),
});

const ApplySchema = z.object({
  disruptionId: z.number().int().positive(),
  changes: z.array(ApplyChangeItemSchema).min(1),
  appliedBy: z.string().optional(),
});

const MarkUnresolvedSchema = z.object({
  disruptionId: z.number().int().positive(),
  timetableIds: z.array(z.number().int().positive()).min(1),
  note: z.string().optional(),
});

function normalizeUntil(until: string | null): string {
  if (!until || until === 'end_of_day') return '18:00';
  return until;
}

export async function analyzeDisruption(req: Request, res: Response): Promise<void> {
  const parsedBody = AnalyzeSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: 'Please describe the disruption message clearly.' });
    return;
  }

  const db = getDb();
  const today = getTodayDate();
  const rawMessage = parsedBody.data.message.trim();

  // Step 1: Parse natural language via Gemini API (or clearly labeled fallback)
  const parsed = await parseDisruptionMessage(rawMessage);

  // Step 2: Run deterministic conflict detection & replacement planner on CURRENT timetable
  const plan = generateReschedulingPlan(db, rawMessage, parsed, today);

  // Step 3: Persist disruption analysis record for audit & apply flow
  const initialStatus =
    plan.overallStatus === 'clarification_needed'
      ? 'clarification_needed'
      : plan.overallStatus === 'no_classes_affected'
      ? 'resolved'
      : 'pending';

  const insertResult = db
    .prepare(
      `
      INSERT INTO disruptions (
        raw_message, parsed_json, ai_source, resource_type, resource_id, resource_name,
        unavailable_from, unavailable_until, reason, status, clarification_question
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      rawMessage,
      JSON.stringify(plan.parsed),
      plan.parsed.aiSource,
      plan.detectedResource?.type ?? null,
      plan.detectedResource?.id ?? null,
      plan.detectedResource?.name ?? null,
      plan.parsed.unavailableFrom,
      plan.parsed.unavailableUntil,
      plan.parsed.reason,
      initialStatus,
      plan.parsed.clarificationQuestion
    );

  const disruptionId = Number(insertResult.lastInsertRowid);
  plan.disruptionId = disruptionId;

  res.json(plan);
}

export function applyDisruptionPlan(req: Request, res: Response): void {
  const body = ApplySchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: 'Invalid apply payload.', details: body.error.flatten() });
    return;
  }

  const db = getDb();
  const today = getTodayDate();
  const { disruptionId, changes, appliedBy = 'Timetable Coordinator' } = body.data;

  const disruption = db.prepare('SELECT * FROM disruptions WHERE id = ?').get(disruptionId) as
    | {
        id: number;
        status: string;
        resource_type: ResourceType | null;
        resource_id: number | null;
        resource_name: string | null;
        unavailable_from: string | null;
        unavailable_until: string | null;
        reason: string | null;
      }
    | undefined;

  if (!disruption) {
    res.status(404).json({ error: 'Disruption record not found.' });
    return;
  }

  if (disruption.status === 'resolved') {
    res.status(409).json({ error: 'This disruption has already been resolved and applied.' });
    return;
  }

  const extraUnavailable =
    disruption.resource_type && disruption.resource_id && disruption.unavailable_from
      ? {
          resourceType: disruption.resource_type,
          resourceId: disruption.resource_id,
          from: disruption.unavailable_from === 'start_of_day' ? '08:00' : disruption.unavailable_from,
          until: normalizeUntil(disruption.unavailable_until),
        }
      : undefined;

  try {
    const result = db.transaction(() => {
      // Independently validate EVERY proposed change against the live DB before committing anything!
      const createdNotifications: Array<Record<string, unknown>> = [];
      const appliedHistory: Array<Record<string, unknown>> = [];

      for (const ch of changes) {
        const before = getTimetableViews(db, today).find((e) => e.id === ch.timetableId);
        if (!before) {
          throw Object.assign(new Error(`Timetable entry #${ch.timetableId} not found.`), { status: 404 });
        }

        const validation = validateTimetable(db, today, {
          timetableId: ch.timetableId,
          facultyId: ch.newFacultyId,
          roomId: ch.newRoomId,
          startTime: ch.newStartTime,
          endTime: ch.newEndTime,
          extraUnavailable,
          requireDeclaredFreeForChanged: true,
        });

        if (!validation.valid) {
          throw Object.assign(new Error('Validation rejected proposed timetable change.'), {
            status: 409,
            validation,
          });
        }

        // Preserve ORIGINAL values from the very first modification (don't overwrite originals on 2nd disruption!)
        const origFacId = before.original_faculty_id ?? before.faculty_id;
        const origRoomId = before.original_room_id ?? before.room_id;
        const origStart = before.original_start_time ?? before.start_time;
        const origEnd = before.original_end_time ?? before.end_time;

        db.prepare(
          `
          UPDATE timetable
          SET faculty_id = ?,
              room_id = ?,
              start_time = ?,
              end_time = ?,
              status = 'modified',
              original_faculty_id = ?,
              original_room_id = ?,
              original_start_time = ?,
              original_end_time = ?,
              disruption_id = ?,
              updated_at = datetime('now')
          WHERE id = ?
        `
        ).run(
          ch.newFacultyId,
          ch.newRoomId,
          ch.newStartTime,
          ch.newEndTime,
          origFacId,
          origRoomId,
          origStart,
          origEnd,
          disruptionId,
          ch.timetableId
        );

        const after = getTimetableViews(db, today).find((e) => e.id === ch.timetableId)!;

        // Audit history
        const histInfo = db
          .prepare(
            `
            INSERT INTO rescheduling_history (
              disruption_id, timetable_id, action_type, previous_state_json, new_state_json, reason, applied_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
          `
          )
          .run(
            disruptionId,
            ch.timetableId,
            ch.actionType,
            JSON.stringify({
              class_name: before.class_name,
              subject_name: before.subject_name,
              faculty_name: before.faculty_name,
              room_name: before.room_name,
              start_time: before.start_time,
              end_time: before.end_time,
              status: before.status,
            }),
            JSON.stringify({
              class_name: after.class_name,
              subject_name: after.subject_name,
              faculty_name: after.faculty_name,
              room_name: after.room_name,
              start_time: after.start_time,
              end_time: after.end_time,
              status: after.status,
            }),
            ch.reason || disruption.reason || 'Disruption resolved',
            appliedBy
          );

        appliedHistory.push({ id: Number(histInfo.lastInsertRowid), before, after });

        // Student Notification
        const notif = buildStudentNotification({
          previous: before,
          newFacultyName: after.faculty_name,
          newRoomName: after.room_name,
          newStartTime: after.start_time,
          newEndTime: after.end_time,
          actionType: ch.actionType,
        });

        const notifInfo = db
          .prepare(
            `
            INSERT INTO notifications (
              disruption_id, timetable_id, affected_class, subject, original_time, new_time, new_faculty, new_room, message
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `
          )
          .run(
            disruptionId,
            ch.timetableId,
            notif.affectedClass,
            notif.subject,
            notif.originalTime,
            notif.newTime,
            notif.newFaculty,
            notif.newRoom,
            notif.message
          );

        createdNotifications.push({
          id: Number(notifInfo.lastInsertRowid),
          disruption_id: disruptionId,
          timetable_id: ch.timetableId,
          affected_class: notif.affectedClass,
          subject: notif.subject,
          original_time: notif.originalTime,
          new_time: notif.newTime,
          new_faculty: notif.newFaculty,
          new_room: notif.newRoom,
          message: notif.message,
        });
      }

      // Persist the unavailability block so subsequent disruptions respect it!
      if (extraUnavailable) {
        const resTypeDb = extraUnavailable.resourceType === 'faculty' ? 'faculty' : 'room';
        db.prepare(
          `
          INSERT INTO resource_availability (
            resource_type, resource_id, day_date, start_time, end_time, is_available, note
          ) VALUES (?, ?, ?, ?, ?, 0, ?)
        `
        ).run(
          resTypeDb,
          extraUnavailable.resourceId,
          today,
          extraUnavailable.from,
          extraUnavailable.until,
          disruption.reason || 'Unavailable (disruption)'
        );
      }

      // Final whole-timetable verification before commit
      const finalValidation = validateTimetable(db, today, { requireDeclaredFreeForChanged: false });
      if (!finalValidation.valid) {
        throw Object.assign(new Error('Post-update timetable validation failed; rolled back.'), {
          status: 409,
          validation: finalValidation,
        });
      }

      db.prepare("UPDATE disruptions SET status = 'resolved', resolved_at = datetime('now') WHERE id = ?").run(
        disruptionId
      );

      return {
        notifications: createdNotifications,
        appliedHistory,
        updatedTimetable: getTimetableViews(db, today),
        validation: finalValidation,
      };
    })();

    res.json({
      message: 'Timetable updated successfully. All conflict checks passed.',
      ...result,
    });
  } catch (err) {
    const e = err as Error & { status?: number; validation?: unknown };
    res.status(e.status || 500).json({
      error: e.message || 'Failed to apply timetable changes.',
      validation: e.validation,
    });
  }
}

export function markDisruptionUnresolved(req: Request, res: Response): void {
  const body = MarkUnresolvedSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: 'Invalid unresolved payload.' });
    return;
  }

  const db = getDb();
  const today = getTodayDate();
  const { disruptionId, timetableIds, note } = body.data;

  const disruption = db.prepare('SELECT * FROM disruptions WHERE id = ?').get(disruptionId) as
    | {
        id: number;
        resource_type: ResourceType | null;
        resource_id: number | null;
        unavailable_from: string | null;
        unavailable_until: string | null;
        reason: string | null;
      }
    | undefined;

  if (!disruption) {
    res.status(404).json({ error: 'Disruption not found.' });
    return;
  }

  const result = db.transaction(() => {
    const createdNotifications: Array<Record<string, unknown>> = [];

    if (disruption.resource_type && disruption.resource_id && disruption.unavailable_from) {
      const resTypeDb = disruption.resource_type === 'faculty' ? 'faculty' : 'room';
      db.prepare(
        `
        INSERT INTO resource_availability (
          resource_type, resource_id, day_date, start_time, end_time, is_available, note
        ) VALUES (?, ?, ?, ?, ?, 0, ?)
      `
      ).run(
        resTypeDb,
        disruption.resource_id,
        today,
        disruption.unavailable_from === 'start_of_day' ? '08:00' : disruption.unavailable_from,
        normalizeUntil(disruption.unavailable_until),
        disruption.reason || 'Unavailable (unresolved disruption)'
      );
    }

    for (const id of timetableIds) {
      const before = getTimetableViews(db, today).find((e) => e.id === id);
      if (!before) continue;

      db.prepare("UPDATE timetable SET status = 'conflict', disruption_id = ?, updated_at = datetime('now') WHERE id = ?").run(
        disruptionId,
        id
      );

      db.prepare(
        `
        INSERT INTO rescheduling_history (
          disruption_id, timetable_id, action_type, previous_state_json, new_state_json, reason, applied_by
        ) VALUES (?, ?, 'flagged_conflict', ?, ?, ?, 'Timetable Coordinator')
      `
      ).run(
        disruptionId,
        id,
        JSON.stringify({
          class_name: before.class_name,
          subject_name: before.subject_name,
          faculty_name: before.faculty_name,
          room_name: before.room_name,
          start_time: before.start_time,
          end_time: before.end_time,
          status: before.status,
        }),
        JSON.stringify({
          class_name: before.class_name,
          subject_name: before.subject_name,
          faculty_name: before.faculty_name,
          room_name: before.room_name,
          start_time: before.start_time,
          end_time: before.end_time,
          status: 'conflict',
        }),
        note || `No same-slot replacement available for ${before.class_name} ${before.subject_name} (${formatSlotDisplay(before.start_time, before.end_time)}).`
      );

      const notif = buildStudentNotification({
        previous: before,
        newFacultyName: before.faculty_name,
        newRoomName: 'TBD (No replacement available)',
        newStartTime: before.start_time,
        newEndTime: before.end_time,
        actionType: 'unresolved',
      });

      const info = db
        .prepare(
          `
          INSERT INTO notifications (
            disruption_id, timetable_id, affected_class, subject, original_time, new_time, new_faculty, new_room, message
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `
        )
        .run(
          disruptionId,
          id,
          notif.affectedClass,
          notif.subject,
          notif.originalTime,
          notif.newTime,
          notif.newFaculty,
          notif.newRoom,
          notif.message
        );

      createdNotifications.push({
        id: Number(info.lastInsertRowid),
        disruption_id: disruptionId,
        timetable_id: id,
        affected_class: notif.affectedClass,
        subject: notif.subject,
        original_time: notif.originalTime,
        new_time: notif.newTime,
        new_faculty: notif.newFaculty,
        new_room: notif.newRoom,
        message: notif.message,
      });
    }

    db.prepare("UPDATE disruptions SET status = 'unresolved' WHERE id = ?").run(disruptionId);

    return {
      updatedTimetable: getTimetableViews(db, today),
      notifications: createdNotifications,
    };
  })();

  res.json({
    message: 'Disruption recorded and affected class flagged as unresolved conflict (no invalid resource assigned).',
    ...result,
  });
}

export function listDisruptions(_req: Request, res: Response): void {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM disruptions ORDER BY created_at DESC, id DESC').all() as Array<Record<string, unknown>>;
  const disruptions = rows.map((r) => ({
    ...r,
    parsed: JSON.parse(String(r.parsed_json || '{}')),
  }));
  res.json({ disruptions });
}
