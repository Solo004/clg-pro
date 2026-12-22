import type Database from 'better-sqlite3';
import { getTodayDate } from '../config.js';
import type {
  AffectedClassPlan,
  ConflictDetail,
  Faculty,
  ParsedDisruption,
  RejectedCandidate,
  ReplacementCandidate,
  ReschedulingPlan,
  ResourceAvailability,
  ResourceType,
  Room,
  TimetableEntryView,
  ValidationResult,
} from '../types/index.js';

export function timeToMinutes(timeStr: string): number {
  const clean = timeStr.trim().toLowerCase();
  if (clean === 'end_of_day') return 23 * 60 + 59;
  if (clean === 'start_of_day') return 0;
  const parts = clean.split(':');
  const hours = Number(parts[0] || 0);
  const mins = Number(parts[1] || 0);
  return hours * 60 + mins;
}

export function formatTimeDisplay(timeStr: string): string {
  if (!timeStr) return '';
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

export function formatSlotDisplay(start: string, end: string): string {
  return `${formatTimeDisplay(start)} – ${formatTimeDisplay(end)}`;
}

export function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  const a1 = timeToMinutes(startA);
  const a2 = timeToMinutes(endA);
  const b1 = timeToMinutes(startB);
  const b2 = timeToMinutes(endB);
  return a1 < b2 && b1 < a2;
}

export function isWithinWindow(start: string, end: string, winStart: string, winEnd: string): boolean {
  return timeToMinutes(start) >= timeToMinutes(winStart) && timeToMinutes(end) <= timeToMinutes(winEnd);
}

export function getTimetableViews(db: Database.Database, dayDate: string = getTodayDate()): TimetableEntryView[] {
  const rows = db
    .prepare(
      `
      SELECT
        t.id,
        t.class_id,
        c.name AS class_name,
        t.subject_id,
        s.name AS subject_name,
        s.code AS subject_code,
        s.type AS subject_type,
        t.faculty_id,
        f.name AS faculty_name,
        f.short_name AS faculty_short_name,
        t.room_id,
        r.name AS room_name,
        r.type AS room_type,
        t.day_date,
        t.start_time,
        t.end_time,
        t.status,
        t.original_faculty_id,
        ofac.name AS original_faculty_name,
        t.original_room_id,
        oroom.name AS original_room_name,
        t.original_start_time,
        t.original_end_time,
        t.disruption_id,
        t.updated_at
      FROM timetable t
      JOIN classes c ON c.id = t.class_id
      JOIN subjects s ON s.id = t.subject_id
      JOIN faculty f ON f.id = t.faculty_id
      JOIN rooms r ON r.id = t.room_id
      LEFT JOIN faculty ofac ON ofac.id = t.original_faculty_id
      LEFT JOIN rooms oroom ON oroom.id = t.original_room_id
      WHERE t.day_date = ?
      ORDER BY t.start_time ASC, c.name ASC
    `
    )
    .all(dayDate) as TimetableEntryView[];

  return rows;
}

export function getAvailabilityWindows(
  db: Database.Database,
  resourceType: 'faculty' | 'room',
  resourceId: number,
  dayDate: string
): ResourceAvailability[] {
  return db
    .prepare(
      `
      SELECT * FROM resource_availability
      WHERE resource_type = ? AND resource_id = ? AND day_date = ?
      ORDER BY is_available DESC, start_time ASC
    `
    )
    .all(resourceType, resourceId, dayDate) as ResourceAvailability[];
}

function getDeclaredFreeLabel(windows: ResourceAvailability[]): string {
  const freeWindows = windows.filter((w) => w.is_available === 1);
  if (freeWindows.length === 0) return 'None declared';
  return freeWindows.map((w) => formatSlotDisplay(w.start_time, w.end_time)).join(', ');
}

function hasDeclaredFreeCovering(windows: ResourceAvailability[], startTime: string, endTime: string): boolean {
  const freeRanges = windows
    .filter((w) => w.is_available === 1)
    .map((w) => ({ start: timeToMinutes(w.start_time), end: timeToMinutes(w.end_time) }))
    .sort((a, b) => a.start - b.start);

  if (freeRanges.length === 0) return false;

  // Merge adjacent/overlapping free intervals
  const merged: Array<{ start: number; end: number }> = [freeRanges[0]];
  for (let i = 1; i < freeRanges.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = freeRanges[i];
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push({ ...curr });
    }
  }

  const targetStart = timeToMinutes(startTime);
  const targetEnd = timeToMinutes(endTime);
  return merged.some((m) => targetStart >= m.start && targetEnd <= m.end);
}

function getActiveUnavailabilityOverlap(
  windows: ResourceAvailability[],
  startTime: string,
  endTime: string
): ResourceAvailability | undefined {
  return windows.find(
    (w) => w.is_available === 0 && timesOverlap(startTime, endTime, w.start_time, w.end_time)
  );
}

export interface AvailabilityCheckResult {
  available: boolean;
  reason: string;
  declaredFreeWindow: string;
}

/**
 * Checks whether a faculty member is available to take a class in [startTime, endTime].
 * Requires:
 *  - Faculty is active
 *  - No active unavailability block (leave/disruption) overlapping the slot
 *  - Explicitly declared free period covers [startTime, endTime] (unless requireDeclaredFree = false for keeping existing assignment)
 *  - No other active timetable lecture assigned to this faculty in the overlapping slot
 */
export function checkFacultyAvailability(
  db: Database.Database,
  facultyId: number,
  dayDate: string,
  startTime: string,
  endTime: string,
  options: {
    excludeTimetableId?: number;
    requireDeclaredFree?: boolean;
    extraUnavailable?: { resourceType: ResourceType; resourceId: number; from: string; until: string };
    entries?: TimetableEntryView[];
  } = {}
): AvailabilityCheckResult {
  const faculty = db.prepare('SELECT * FROM faculty WHERE id = ?').get(facultyId) as Faculty | undefined;
  if (!faculty || faculty.is_active === 0) {
    return { available: false, reason: 'Faculty member not found or inactive.', declaredFreeWindow: 'None' };
  }

  const windows = getAvailabilityWindows(db, 'faculty', facultyId, dayDate);
  const declaredFreeWindow = getDeclaredFreeLabel(windows);

  // Check transient/pending disruption unavailability
  if (
    options.extraUnavailable &&
    options.extraUnavailable.resourceType === 'faculty' &&
    options.extraUnavailable.resourceId === facultyId &&
    timesOverlap(startTime, endTime, options.extraUnavailable.from, options.extraUnavailable.until)
  ) {
    return {
      available: false,
      reason: `${faculty.name} is marked unavailable from ${formatSlotDisplay(
        options.extraUnavailable.from,
        options.extraUnavailable.until
      )} by the current disruption.`,
      declaredFreeWindow,
    };
  }

  // Check persisted unavailability blocks (e.g. previous disruptions)
  const blocked = getActiveUnavailabilityOverlap(windows, startTime, endTime);
  if (blocked) {
    return {
      available: false,
      reason: `${faculty.name} is unavailable (${blocked.note || 'disruption'}) during ${formatSlotDisplay(
        blocked.start_time,
        blocked.end_time
      )}.`,
      declaredFreeWindow,
    };
  }

  // Check teaching conflict against current timetable
  const entries = options.entries ?? getTimetableViews(db, dayDate);
  const conflict = entries.find(
    (e) =>
      e.id !== options.excludeTimetableId &&
      e.status !== 'cancelled' &&
      e.faculty_id === facultyId &&
      timesOverlap(startTime, endTime, e.start_time, e.end_time)
  );
  if (conflict) {
    return {
      available: false,
      reason: `Faculty conflict: ${faculty.name} is already teaching ${conflict.class_name} ${conflict.subject_name} (${formatSlotDisplay(
        conflict.start_time,
        conflict.end_time
      )}).`,
      declaredFreeWindow,
    };
  }

  // Strictly honor declared free periods when selecting replacements or new time slots
  const requireDeclaredFree = options.requireDeclaredFree ?? true;
  if (requireDeclaredFree && !hasDeclaredFreeCovering(windows, startTime, endTime)) {
    return {
      available: false,
      reason:
        declaredFreeWindow === 'None declared'
          ? `${faculty.name} has no declared free period covering ${formatSlotDisplay(startTime, endTime)}.`
          : `${faculty.name} is only declared free during ${declaredFreeWindow}, not ${formatSlotDisplay(
              startTime,
              endTime
            )}.`,
      declaredFreeWindow,
    };
  }

  return {
    available: true,
    reason:
      declaredFreeWindow !== 'None declared'
        ? `Free during declared period (${declaredFreeWindow}) with no teaching conflicts.`
        : `No overlapping lecture or unavailability block.`,
    declaredFreeWindow,
  };
}

/**
 * Checks whether a classroom or laboratory is available in [startTime, endTime].
 */
export function checkRoomAvailability(
  db: Database.Database,
  roomId: number,
  dayDate: string,
  startTime: string,
  endTime: string,
  options: {
    excludeTimetableId?: number;
    requiredType?: 'classroom' | 'laboratory';
    requireDeclaredFree?: boolean;
    extraUnavailable?: { resourceType: ResourceType; resourceId: number; from: string; until: string };
    entries?: TimetableEntryView[];
  } = {}
): AvailabilityCheckResult {
  const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId) as Room | undefined;
  if (!room) {
    return { available: false, reason: 'Room not found.', declaredFreeWindow: 'None' };
  }

  const windows = getAvailabilityWindows(db, 'room', roomId, dayDate);
  const declaredFreeWindow = getDeclaredFreeLabel(windows);

  if (options.requiredType && room.type !== options.requiredType) {
    return {
      available: false,
      reason: `Room type mismatch: ${room.name} is a ${room.type}, but a ${options.requiredType} is required.`,
      declaredFreeWindow,
    };
  }

  if (room.is_operational === 0) {
    return {
      available: false,
      reason: `${room.name} is currently marked non-operational.`,
      declaredFreeWindow,
    };
  }

  if (
    options.extraUnavailable &&
    (options.extraUnavailable.resourceType === 'classroom' || options.extraUnavailable.resourceType === 'laboratory') &&
    options.extraUnavailable.resourceId === roomId &&
    timesOverlap(startTime, endTime, options.extraUnavailable.from, options.extraUnavailable.until)
  ) {
    return {
      available: false,
      reason: `${room.name} is marked unavailable from ${formatSlotDisplay(
        options.extraUnavailable.from,
        options.extraUnavailable.until
      )} by the current disruption.`,
      declaredFreeWindow,
    };
  }

  const blocked = getActiveUnavailabilityOverlap(windows, startTime, endTime);
  if (blocked) {
    return {
      available: false,
      reason: `${room.name} is unavailable (${blocked.note || 'disruption'}) during ${formatSlotDisplay(
        blocked.start_time,
        blocked.end_time
      )}.`,
      declaredFreeWindow,
    };
  }

  const entries = options.entries ?? getTimetableViews(db, dayDate);
  const conflict = entries.find(
    (e) =>
      e.id !== options.excludeTimetableId &&
      e.status !== 'cancelled' &&
      e.room_id === roomId &&
      timesOverlap(startTime, endTime, e.start_time, e.end_time)
  );
  if (conflict) {
    return {
      available: false,
      reason: `Room conflict: ${room.name} is occupied by ${conflict.class_name} ${conflict.subject_name} (${formatSlotDisplay(
        conflict.start_time,
        conflict.end_time
      )}).`,
      declaredFreeWindow,
    };
  }

  const requireDeclaredFree = options.requireDeclaredFree ?? true;
  if (requireDeclaredFree && !hasDeclaredFreeCovering(windows, startTime, endTime)) {
    return {
      available: false,
      reason:
        declaredFreeWindow === 'None declared'
          ? `${room.name} has no declared free period covering ${formatSlotDisplay(startTime, endTime)}.`
          : `${room.name} is only declared free during ${declaredFreeWindow}, not ${formatSlotDisplay(
              startTime,
              endTime
            )}.`,
      declaredFreeWindow,
    };
  }

  return {
    available: true,
    reason:
      declaredFreeWindow !== 'None declared'
        ? `Available during declared free period (${declaredFreeWindow}) with no room conflicts.`
        : `No overlapping class or unavailability block.`,
    declaredFreeWindow,
  };
}

/**
 * Checks whether a student class (e.g. SY-A, SY-B) already has another lecture in [startTime, endTime].
 */
export function checkClassConflict(
  db: Database.Database,
  classId: number,
  dayDate: string,
  startTime: string,
  endTime: string,
  options: { excludeTimetableId?: number; entries?: TimetableEntryView[] } = {}
): { hasConflict: boolean; conflictEntry: TimetableEntryView | null; reason: string } {
  const entries = options.entries ?? getTimetableViews(db, dayDate);
  const conflict = entries.find(
    (e) =>
      e.id !== options.excludeTimetableId &&
      e.status !== 'cancelled' &&
      e.class_id === classId &&
      timesOverlap(startTime, endTime, e.start_time, e.end_time)
  );

  if (conflict) {
    return {
      hasConflict: true,
      conflictEntry: conflict,
      reason: `Class conflict: ${conflict.class_name} already has ${conflict.subject_name} (${formatSlotDisplay(
        conflict.start_time,
        conflict.end_time
      )}) in ${conflict.room_name}.`,
    };
  }

  return {
    hasConflict: false,
    conflictEntry: null,
    reason: 'No class conflict detected.',
  };
}

/**
 * Validates the entire timetable (optionally simulating a single entry update).
 * Never permits faculty conflicts, class conflicts, room conflicts, lab-in-classroom mismatches,
 * or scheduling into a blocked unavailability window.
 */
export function validateTimetable(
  db: Database.Database,
  dayDate: string = getTodayDate(),
  proposedUpdate?: {
    timetableId?: number;
    facultyId?: number;
    roomId?: number;
    startTime?: string;
    endTime?: string;
    extraUnavailable?: { resourceType: ResourceType; resourceId: number; from: string; until: string };
    requireDeclaredFreeForChanged?: boolean;
  }
): ValidationResult {
  const baseEntries = getTimetableViews(db, dayDate);
  const entries = baseEntries.map((e) => ({ ...e }));

  const conflicts: ConflictDetail[] = [];
  let availabilityFailed = false;
  let roomTypeFailed = false;
  let facultyFailed = false;
  let classFailed = false;
  let roomFailed = false;

  const originalEntry =
    proposedUpdate?.timetableId !== undefined
      ? baseEntries.find((e) => e.id === proposedUpdate.timetableId)
      : undefined;

  if (proposedUpdate?.timetableId !== undefined) {
    const target = entries.find((e) => e.id === proposedUpdate.timetableId);
    if (!target) {
      return {
        valid: false,
        conflicts: [{ type: 'availability', severity: 'error', message: 'Target timetable entry not found.' }],
        checksPerformed: {
          facultyConflictCheck: 'passed',
          classConflictCheck: 'passed',
          roomConflictCheck: 'passed',
          roomTypeCheck: 'passed',
          availabilityCheck: 'failed',
        },
      };
    }

    if (proposedUpdate.facultyId !== undefined && proposedUpdate.facultyId !== target.faculty_id) {
      const f = db.prepare('SELECT * FROM faculty WHERE id = ?').get(proposedUpdate.facultyId) as Faculty | undefined;
      if (!f) {
        availabilityFailed = true;
        conflicts.push({ type: 'availability', severity: 'error', message: 'Replacement faculty not found.' });
      } else {
        target.faculty_id = f.id;
        target.faculty_name = f.name;
        target.faculty_short_name = f.short_name;
      }
    }

    if (proposedUpdate.roomId !== undefined && proposedUpdate.roomId !== target.room_id) {
      const r = db.prepare('SELECT * FROM rooms WHERE id = ?').get(proposedUpdate.roomId) as Room | undefined;
      if (!r) {
        availabilityFailed = true;
        conflicts.push({ type: 'availability', severity: 'error', message: 'Replacement room not found.' });
      } else {
        target.room_id = r.id;
        target.room_name = r.name;
        target.room_type = r.type;
      }
    }

    if (proposedUpdate.startTime) target.start_time = proposedUpdate.startTime;
    if (proposedUpdate.endTime) target.end_time = proposedUpdate.endTime;
    if (target.status === 'conflict') target.status = 'modified';
  }

  const activeEntries = entries.filter((e) => e.status !== 'cancelled');

  // 1. Pairwise checks: Faculty, Class, Room conflicts
  for (let i = 0; i < activeEntries.length; i++) {
    for (let j = i + 1; j < activeEntries.length; j++) {
      const a = activeEntries[i];
      const b = activeEntries[j];
      if (!timesOverlap(a.start_time, a.end_time, b.start_time, b.end_time)) continue;

      const slot = formatSlotDisplay(a.start_time, a.end_time);

      if (a.faculty_id === b.faculty_id) {
        facultyFailed = true;
        conflicts.push({
          type: 'faculty',
          severity: 'error',
          message: `Faculty conflict: ${a.faculty_name} is assigned to both ${a.class_name} ${a.subject_name} and ${b.class_name} ${b.subject_name} during ${slot}.`,
          timetableId: a.id,
          conflictingTimetableId: b.id,
          resourceName: a.faculty_name,
          slot,
        });
      }

      if (a.class_id === b.class_id) {
        classFailed = true;
        conflicts.push({
          type: 'class',
          severity: 'error',
          message: `Class conflict: ${a.class_name} has both ${a.subject_name} and ${b.subject_name} scheduled during ${slot}.`,
          timetableId: a.id,
          conflictingTimetableId: b.id,
          resourceName: a.class_name,
          slot,
        });
      }

      if (a.room_id === b.room_id) {
        roomFailed = true;
        conflicts.push({
          type: 'room',
          severity: 'error',
          message: `Room conflict: ${a.room_name} is double-booked for ${a.class_name} ${a.subject_name} and ${b.class_name} ${b.subject_name} during ${slot}.`,
          timetableId: a.id,
          conflictingTimetableId: b.id,
          resourceName: a.room_name,
          slot,
        });
      }
    }
  }

  // 2. Room type rule + unavailability blocks
  for (const e of activeEntries) {
    if (e.subject_type === 'lab' && e.room_type !== 'laboratory') {
      roomTypeFailed = true;
      conflicts.push({
        type: 'room_type',
        severity: 'error',
        message: `Lab constraint violated: ${e.class_name} ${e.subject_name} must be assigned to a laboratory, not ${e.room_name} (${e.room_type}).`,
        timetableId: e.id,
        resourceName: e.room_name,
        slot: formatSlotDisplay(e.start_time, e.end_time),
      });
    }

    const isProposedTarget = proposedUpdate && e.id === proposedUpdate.timetableId;
    const facChanged = isProposedTarget && originalEntry && e.faculty_id !== originalEntry.faculty_id;
    const roomChanged = isProposedTarget && originalEntry && e.room_id !== originalEntry.room_id;
    const timeChanged =
      isProposedTarget &&
      originalEntry &&
      (e.start_time !== originalEntry.start_time || e.end_time !== originalEntry.end_time);

    const checkDeclared = proposedUpdate?.requireDeclaredFreeForChanged ?? true;

    const facCheck = checkFacultyAvailability(db, e.faculty_id, dayDate, e.start_time, e.end_time, {
      excludeTimetableId: e.id,
      requireDeclaredFree: Boolean(checkDeclared && (facChanged || timeChanged)),
      extraUnavailable: proposedUpdate?.extraUnavailable,
      entries: activeEntries,
    });
    if (!facCheck.available && !facCheck.reason.startsWith('Faculty conflict:')) {
      availabilityFailed = true;
      conflicts.push({
        type: 'availability',
        severity: 'error',
        message: facCheck.reason,
        timetableId: e.id,
        resourceName: e.faculty_name,
        slot: formatSlotDisplay(e.start_time, e.end_time),
      });
    }

    const roomCheck = checkRoomAvailability(db, e.room_id, dayDate, e.start_time, e.end_time, {
      excludeTimetableId: e.id,
      requiredType: e.subject_type === 'lab' ? 'laboratory' : undefined,
      requireDeclaredFree: Boolean(checkDeclared && (roomChanged || timeChanged)),
      extraUnavailable: proposedUpdate?.extraUnavailable,
      entries: activeEntries,
    });
    if (
      !roomCheck.available &&
      !roomCheck.reason.startsWith('Room conflict:') &&
      !roomCheck.reason.startsWith('Room type mismatch:')
    ) {
      availabilityFailed = true;
      conflicts.push({
        type: 'availability',
        severity: 'error',
        message: roomCheck.reason,
        timetableId: e.id,
        resourceName: e.room_name,
        slot: formatSlotDisplay(e.start_time, e.end_time),
      });
    }
  }

  return {
    valid: conflicts.length === 0,
    conflicts,
    checksPerformed: {
      facultyConflictCheck: facultyFailed ? 'failed' : 'passed',
      classConflictCheck: classFailed ? 'failed' : 'passed',
      roomConflictCheck: roomFailed ? 'failed' : 'passed',
      roomTypeCheck: roomTypeFailed ? 'failed' : 'passed',
      availabilityCheck: availabilityFailed ? 'failed' : 'passed',
    },
  };
}

/**
 * Finds available faculty candidates (and clearly explains why others were rejected)
 * for a given timetable entry's slot.
 */
export function findAvailableFaculty(
  db: Database.Database,
  entry: TimetableEntryView,
  options: {
    extraUnavailable?: { resourceType: ResourceType; resourceId: number; from: string; until: string };
    entries?: TimetableEntryView[];
  } = {}
): { candidates: ReplacementCandidate[]; rejected: RejectedCandidate[] } {
  const allFaculty = db.prepare('SELECT * FROM faculty WHERE is_active = 1 ORDER BY id ASC').all() as Faculty[];
  const entries = options.entries ?? getTimetableViews(db, entry.day_date);

  const candidates: ReplacementCandidate[] = [];
  const rejected: RejectedCandidate[] = [];

  for (const fac of allFaculty) {
    if (fac.id === entry.faculty_id) continue;

    const check = checkFacultyAvailability(db, fac.id, entry.day_date, entry.start_time, entry.end_time, {
      excludeTimetableId: entry.id,
      requireDeclaredFree: true,
      extraUnavailable: options.extraUnavailable,
      entries,
    });

    if (!check.available) {
      rejected.push({
        name: fac.name,
        type: 'faculty',
        reason: check.reason,
        declaredFreeWindow: check.declaredFreeWindow,
      });
      continue;
    }

    // Score candidate deterministically for balanced workload and subject fit
    let score = 100;
    const reasons: string[] = [];

    const dailyLoad = entries.filter((e) => e.status !== 'cancelled' && e.faculty_id === fac.id).length;
    if (dailyLoad === 0) {
      score += 35;
      reasons.push('Lowest daily teaching load (0 scheduled lectures today)');
    } else {
      score -= dailyLoad * 15;
      reasons.push(`Has ${dailyLoad} other scheduled lecture(s) today`);
    }

    const backToBack = entries.some(
      (e) =>
        e.status !== 'cancelled' &&
        e.faculty_id === fac.id &&
        (e.end_time === entry.start_time || e.start_time === entry.end_time)
    );
    if (backToBack) {
      score -= 20;
      reasons.push('would result in back-to-back lectures');
    } else {
      score += 10;
      reasons.push('no back-to-back fatigue');
    }

    const sameClassToday = entries.some(
      (e) => e.status !== 'cancelled' && e.faculty_id === fac.id && e.class_id === entry.class_id
    );
    if (sameClassToday) {
      score -= 10;
      reasons.push(`already teaches ${entry.class_name} today`);
    }

    const qualified = fac.subjects_qualified
      .toLowerCase()
      .split(',')
      .some((q) => entry.subject_name.toLowerCase().includes(q.trim()) || q.trim().includes(entry.subject_name.toLowerCase()));
    if (qualified) {
      score += 20;
      reasons.unshift(`Qualified to teach ${entry.subject_name}`);
    }

    const validation = validateTimetable(db, entry.day_date, {
      timetableId: entry.id,
      facultyId: fac.id,
      extraUnavailable: options.extraUnavailable,
      requireDeclaredFreeForChanged: true,
    });

    if (!validation.valid) {
      rejected.push({
        name: fac.name,
        type: 'faculty',
        reason: validation.conflicts.map((c) => c.message).join(' '),
        declaredFreeWindow: check.declaredFreeWindow,
      });
      continue;
    }

    candidates.push({
      id: `fac-${entry.id}-${fac.id}-${entry.start_time}`,
      kind: 'same_slot_faculty',
      isRecommended: false,
      timetableId: entry.id,
      newFacultyId: fac.id,
      newFacultyName: fac.name,
      newRoomId: entry.room_id,
      newRoomName: entry.room_name,
      newRoomType: entry.room_type,
      newStartTime: entry.start_time,
      newEndTime: entry.end_time,
      availabilityWindow: check.declaredFreeWindow,
      reason: `Free ${check.declaredFreeWindow}. ${reasons.join('; ')}. All conflict checks passed.`,
      score,
      validation,
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  if (candidates.length > 0) {
    candidates[0].isRecommended = true;
  }

  return { candidates, rejected };
}

/**
 * Finds available rooms/labs (and clearly explains why others were rejected)
 * for a given timetable entry's slot. Strictly enforces lab-only rule for lab sessions.
 */
export function findAvailableRoom(
  db: Database.Database,
  entry: TimetableEntryView,
  options: {
    extraUnavailable?: { resourceType: ResourceType; resourceId: number; from: string; until: string };
    entries?: TimetableEntryView[];
  } = {}
): { candidates: ReplacementCandidate[]; rejected: RejectedCandidate[] } {
  const allRooms = db.prepare('SELECT * FROM rooms ORDER BY id ASC').all() as Room[];
  const entries = options.entries ?? getTimetableViews(db, entry.day_date);
  const requiredType = entry.subject_type === 'lab' ? 'laboratory' : 'classroom';

  const candidates: ReplacementCandidate[] = [];
  const rejected: RejectedCandidate[] = [];

  for (const room of allRooms) {
    if (room.id === entry.room_id) continue;

    const check = checkRoomAvailability(db, room.id, entry.day_date, entry.start_time, entry.end_time, {
      excludeTimetableId: entry.id,
      requiredType: entry.subject_type === 'lab' ? 'laboratory' : undefined,
      requireDeclaredFree: true,
      extraUnavailable: options.extraUnavailable,
      entries,
    });

    if (!check.available) {
      rejected.push({
        name: room.name,
        type: room.type,
        reason: check.reason,
        declaredFreeWindow: check.declaredFreeWindow,
      });
      continue;
    }

    const validation = validateTimetable(db, entry.day_date, {
      timetableId: entry.id,
      roomId: room.id,
      extraUnavailable: options.extraUnavailable,
      requireDeclaredFreeForChanged: true,
    });

    if (!validation.valid) {
      rejected.push({
        name: room.name,
        type: room.type,
        reason: validation.conflicts.map((c) => c.message).join(' '),
        declaredFreeWindow: check.declaredFreeWindow,
      });
      continue;
    }

    const typeMatchBonus = room.type === requiredType ? 25 : 0;
    const score = 100 + typeMatchBonus;

    candidates.push({
      id: `room-${entry.id}-${room.id}-${entry.start_time}`,
      kind: 'same_slot_room',
      isRecommended: false,
      timetableId: entry.id,
      newFacultyId: entry.faculty_id,
      newFacultyName: entry.faculty_name,
      newRoomId: room.id,
      newRoomName: room.name,
      newRoomType: room.type,
      newStartTime: entry.start_time,
      newEndTime: entry.end_time,
      availabilityWindow: check.declaredFreeWindow,
      reason: `${room.name} (${room.type}) is declared free ${check.declaredFreeWindow} with no conflicts.`,
      score,
      validation,
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  if (candidates.length > 0) {
    candidates[0].isRecommended = true;
  }

  return { candidates, rejected };
}

/**
 * Checks whether an entry can be safely shifted to an alternative time slot (e.g., 12:00–13:00)
 * where BOTH the faculty, student class, and an appropriate room/lab are explicitly free.
 * Never alters any existing scheduled lecture.
 */
function findTimeShiftAlternatives(
  db: Database.Database,
  entry: TimetableEntryView,
  extraUnavailable?: { resourceType: ResourceType; resourceId: number; from: string; until: string }
): ReplacementCandidate[] {
  const slots = [
    { start: '10:00', end: '11:00' },
    { start: '11:00', end: '12:00' },
    { start: '12:00', end: '13:00' },
  ];

  const entries = getTimetableViews(db, entry.day_date);
  const allRooms = db.prepare('SELECT * FROM rooms ORDER BY id ASC').all() as Room[];
  const results: ReplacementCandidate[] = [];

  for (const slot of slots) {
    if (slot.start === entry.start_time && slot.end === entry.end_time) continue;

    // 1. Check class conflict in target slot
    const classCheck = checkClassConflict(db, entry.class_id, entry.day_date, slot.start, slot.end, {
      excludeTimetableId: entry.id,
      entries,
    });
    if (classCheck.hasConflict) continue;

    // 2. Check faculty availability in target slot (must be explicitly declared free!)
    const facCheck = checkFacultyAvailability(db, entry.faculty_id, entry.day_date, slot.start, slot.end, {
      excludeTimetableId: entry.id,
      requireDeclaredFree: true,
      extraUnavailable,
      entries,
    });
    if (!facCheck.available) continue;

    // 3. Find compatible room/lab declared free in target slot
    for (const room of allRooms) {
      const roomCheck = checkRoomAvailability(db, room.id, entry.day_date, slot.start, slot.end, {
        excludeTimetableId: entry.id,
        requiredType: entry.subject_type === 'lab' ? 'laboratory' : undefined,
        requireDeclaredFree: true,
        extraUnavailable,
        entries,
      });
      if (!roomCheck.available) continue;

      const validation = validateTimetable(db, entry.day_date, {
        timetableId: entry.id,
        roomId: room.id,
        startTime: slot.start,
        endTime: slot.end,
        extraUnavailable,
        requireDeclaredFreeForChanged: true,
      });
      if (!validation.valid) continue;

      results.push({
        id: `shift-${entry.id}-${room.id}-${slot.start}`,
        kind: 'time_shift',
        isRecommended: false,
        timetableId: entry.id,
        newFacultyId: entry.faculty_id,
        newFacultyName: entry.faculty_name,
        newRoomId: room.id,
        newRoomName: room.name,
        newRoomType: room.type,
        newStartTime: slot.start,
        newEndTime: slot.end,
        availabilityWindow: `${entry.faculty_name}: ${facCheck.declaredFreeWindow} | ${room.name}: ${roomCheck.declaredFreeWindow}`,
        reason: `Optional time-slot shift to ${formatSlotDisplay(slot.start, slot.end)} in ${room.name}. ${entry.faculty_name} is free (${facCheck.declaredFreeWindow}), ${room.name} is free (${roomCheck.declaredFreeWindow}), and ${entry.class_name} has no class at this hour. Existing lectures remain untouched.`,
        score: 80,
        validation,
      });
    }
  }

  return results;
}

export function resolveResourceRecord(
  db: Database.Database,
  resourceName: string | null,
  resourceType: ResourceType | null
): { id: number; name: string; type: ResourceType } | null {
  if (!resourceName) return null;
  const needle = resourceName.trim().toLowerCase().replace(/^prof\.?\s*/i, '').replace(/\s*sir$/i, '').replace(/\s*ma'?am$/i, '').trim();

  if (!resourceType || resourceType === 'faculty') {
    const faculties = db.prepare('SELECT * FROM faculty').all() as Faculty[];
    const match = faculties.find(
      (f) =>
        f.short_name.toLowerCase() === needle ||
        f.name.toLowerCase() === needle ||
        f.name.toLowerCase().includes(needle) ||
        needle.includes(f.short_name.toLowerCase())
    );
    if (match) {
      return { id: match.id, name: match.name, type: 'faculty' };
    }
  }

  if (!resourceType || resourceType === 'classroom' || resourceType === 'laboratory') {
    const rooms = db.prepare('SELECT * FROM rooms').all() as Room[];
    const normalizedNeedle = needle.replace(/^room\s*/i, '').trim();
    const match = rooms.find(
      (r) =>
        r.name.toLowerCase() === needle ||
        r.name.toLowerCase() === `room ${normalizedNeedle}` ||
        r.name.toLowerCase() === `lab ${normalizedNeedle.replace(/^lab\s*/i, '')}` ||
        r.name.toLowerCase().includes(needle)
    );
    if (match) {
      return { id: match.id, name: match.name, type: match.type };
    }
  }

  return null;
}

/**
 * Main deterministic rescheduling planner.
 * Always builds directly on the CURRENT (already-updated) timetable in the database,
 * guaranteeing that previous disruptions' changes are preserved and revalidated.
 */
export function generateReschedulingPlan(
  db: Database.Database,
  rawMessage: string,
  parsed: ParsedDisruption,
  dayDate: string = getTodayDate()
): ReschedulingPlan {
  const entries = getTimetableViews(db, dayDate);
  const preservedChangesCount = entries.filter((e) => e.status === 'modified').length;
  const previousDisruptionsCount = (
    db.prepare("SELECT COUNT(*) as cnt FROM disruptions WHERE status IN ('resolved', 'unresolved')").get() as {
      cnt: number;
    }
  ).cnt;
  const currentTimetableValidation = validateTimetable(db, dayDate, { requireDeclaredFreeForChanged: false });

  if (parsed.ambiguous || !parsed.resource || !parsed.unavailableFrom) {
    return {
      dayDate,
      rawMessage,
      parsed,
      detectedResource: null,
      affectedClasses: [],
      overallStatus: 'clarification_needed',
      headline: 'Additional Clarification Needed',
      explanation:
        parsed.clarificationQuestion ||
        'Please specify the faculty member or room name and the exact time period they are unavailable.',
      preservedChangesCount,
      previousDisruptionsCount,
      currentTimetableValidation,
    };
  }

  const detectedResource = resolveResourceRecord(db, parsed.resource, parsed.resourceType);
  if (!detectedResource) {
    return {
      dayDate,
      rawMessage,
      parsed: {
        ...parsed,
        ambiguous: true,
        clarificationQuestion: `We could not find "${parsed.resource}" in the college faculty or rooms directory. Please verify the name (e.g., Patil, Kulkarni, Joshi, Deshmukh, Room 301, Room 302, Room 303, Lab 1, or Lab 2).`,
      },
      detectedResource: null,
      affectedClasses: [],
      overallStatus: 'clarification_needed',
      headline: 'Resource Not Found in Directory',
      explanation: `Could not match "${parsed.resource}" to an existing faculty member, classroom, or laboratory.`,
      preservedChangesCount,
      previousDisruptionsCount,
      currentTimetableValidation,
    };
  }

  const fromTime = parsed.unavailableFrom === 'start_of_day' ? '08:00' : parsed.unavailableFrom;
  const untilTime = !parsed.unavailableUntil || parsed.unavailableUntil === 'end_of_day' ? '18:00' : parsed.unavailableUntil;

  const extraUnavailable = {
    resourceType: detectedResource.type,
    resourceId: detectedResource.id,
    from: fromTime,
    until: untilTime,
  };

  const affectedEntries = entries.filter((e) => {
    if (e.status === 'cancelled') return false;
    if (!timesOverlap(e.start_time, e.end_time, fromTime, untilTime)) return false;
    if (detectedResource.type === 'faculty') {
      return e.faculty_id === detectedResource.id;
    }
    return e.room_id === detectedResource.id;
  });

  if (affectedEntries.length === 0) {
    return {
      dayDate,
      rawMessage,
      parsed: {
        ...parsed,
        resource: detectedResource.name,
        resourceType: detectedResource.type,
        affectedClasses: [],
      },
      detectedResource,
      affectedClasses: [],
      overallStatus: 'no_classes_affected',
      headline: 'No Scheduled Classes Affected',
      explanation: `${detectedResource.name} has no active lectures scheduled during ${formatSlotDisplay(
        fromTime,
        untilTime
      )} in the current timetable.`,
      preservedChangesCount,
      previousDisruptionsCount,
      currentTimetableValidation,
    };
  }

  const affectedPlans: AffectedClassPlan[] = affectedEntries.map((entry) => {
    const sameSlotResult =
      detectedResource.type === 'faculty'
        ? findAvailableFaculty(db, entry, { extraUnavailable, entries })
        : findAvailableRoom(db, entry, { extraUnavailable, entries });

    const timeShiftOptions =
      sameSlotResult.candidates.length === 0
        ? findTimeShiftAlternatives(db, entry, extraUnavailable)
        : [];

    const recommended = sameSlotResult.candidates.find((c) => c.isRecommended) ?? null;
    const canSameSlot = sameSlotResult.candidates.length > 0;
    const hasShift = timeShiftOptions.length > 0;

    let statusLabel = 'Replacement Available';
    let summary = '';
    if (canSameSlot && recommended) {
      statusLabel = 'Same-Slot Replacement Ready';
      summary =
        detectedResource.type === 'faculty'
          ? `Recommended replacement: ${recommended.newFacultyName} for ${entry.class_name} ${entry.subject_name} (${formatSlotDisplay(
              entry.start_time,
              entry.end_time
            )}).`
          : `Recommended room: ${recommended.newRoomName} for ${entry.class_name} ${entry.subject_name} (${formatSlotDisplay(
              entry.start_time,
              entry.end_time
            )}).`;
    } else {
      statusLabel = 'No Same-Slot Replacement Available';
      summary =
        detectedResource.type === 'laboratory'
          ? `${entry.class_name} ${entry.subject_name} (${formatSlotDisplay(
              entry.start_time,
              entry.end_time
            )}) cannot be rescheduled in the same slot because no laboratory is free during ${formatSlotDisplay(
              entry.start_time,
              entry.end_time
            )}.${
              hasShift
                ? ` An optional time-slot shift to ${formatSlotDisplay(
                    timeShiftOptions[0].newStartTime,
                    timeShiftOptions[0].newEndTime
                  )} in ${timeShiftOptions[0].newRoomName} is available for coordinator review.`
                : ''
            }`
          : `No valid same-slot replacement was found for ${entry.class_name} ${entry.subject_name} (${formatSlotDisplay(
              entry.start_time,
              entry.end_time
            )}).`;
    }

    return {
      entry,
      disruptionReason: parsed.reason || 'Unavailable',
      canRescheduleSameSlot: canSameSlot,
      hasTimeShiftAlternative: hasShift,
      statusLabel,
      summary,
      recommended,
      sameSlotOptions: sameSlotResult.candidates,
      timeShiftOptions,
      rejectedOptions: sameSlotResult.rejected,
    };
  });

  const allSameSlot = affectedPlans.every((a) => a.canRescheduleSameSlot);
  const noneSameSlot = affectedPlans.every((a) => !a.canRescheduleSameSlot);

  const overallStatus = allSameSlot
    ? 'solution_available'
    : noneSameSlot
    ? 'no_same_slot_solution'
    : 'partial_solution';

  const headline =
    overallStatus === 'solution_available'
      ? `${affectedPlans.length} Affected Class${affectedPlans.length > 1 ? 'es' : ''} — Valid Replacement Found`
      : overallStatus === 'no_same_slot_solution'
      ? `Cannot Reschedule in Current Slot (${affectedPlans.length} Class${affectedPlans.length > 1 ? 'es' : ''} Affected)`
      : `Partial Solution Available (${affectedPlans.filter((a) => a.canRescheduleSameSlot).length}/${affectedPlans.length} Same-Slot)`;

  const explanation =
    overallStatus === 'solution_available'
      ? `All constraints verified (faculty, class, room, room type, and declared free periods).${
          preservedChangesCount > 0 ? ` ${preservedChangesCount} earlier timetable modification(s) are preserved.` : ''
        }`
      : `Strict availability & room-type constraints prevented assigning a replacement in the original time slot without inventing resources.${
          preservedChangesCount > 0 ? ` ${preservedChangesCount} earlier timetable modification(s) remain intact.` : ''
        }`;

  return {
    dayDate,
    rawMessage,
    parsed: {
      ...parsed,
      resource: detectedResource.name,
      resourceType: detectedResource.type,
      affectedClasses: affectedEntries.map((e) => `${e.class_name} ${e.subject_name}`),
    },
    detectedResource,
    affectedClasses: affectedPlans,
    overallStatus,
    headline,
    explanation,
    preservedChangesCount,
    previousDisruptionsCount,
    currentTimetableValidation,
  };
}
