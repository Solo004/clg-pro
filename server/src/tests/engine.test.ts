import assert from 'node:assert/strict';
import test from 'node:test';
import { getTodayDate } from '../config.js';
import { createInMemoryDb } from '../db/database.js';
import { parseDisruptionFallback } from '../services/aiService.js';
import {
  checkClassConflict,
  checkFacultyAvailability,
  checkRoomAvailability,
  generateReschedulingPlan,
  getTimetableViews,
  validateTimetable,
} from '../services/schedulingEngine.js';

test('Initial AIgnite 2026 timetable is valid with zero conflicts', () => {
  const db = createInMemoryDb();
  const today = getTodayDate();
  const entries = getTimetableViews(db, today);
  assert.equal(entries.length, 4);

  const validation = validateTimetable(db, today);
  assert.equal(validation.valid, true);
  assert.equal(validation.conflicts.length, 0);
  db.close();
});

test('Natural language variants for Patil leave parse equivalently', () => {
  const messages = [
    'Patil sir is on leave after 11.',
    "Patil sir won't be available post 11.",
    'Patil sir has taken leave from 11 AM.',
  ];
  for (const msg of messages) {
    const parsed = parseDisruptionFallback(msg);
    assert.equal(parsed.ambiguous, false, `Expected non-ambiguous parse for: ${msg}`);
    assert.equal(parsed.resource, 'Patil');
    assert.equal(parsed.resourceType, 'faculty');
    assert.equal(parsed.unavailableFrom, '11:00');
    assert.equal(parsed.unavailableUntil, 'end_of_day');
    assert.equal(parsed.aiSource, 'fallback');
  }
});

test('Scenario 1: "Patil sir is on leave after 11." recommends Deshmukh for SY-B DSA', () => {
  const db = createInMemoryDb();
  const today = getTodayDate();
  const parsed = parseDisruptionFallback('Patil sir is on leave after 11.');
  const plan = generateReschedulingPlan(db, 'Patil sir is on leave after 11.', parsed, today);

  assert.equal(plan.overallStatus, 'solution_available');
  assert.equal(plan.affectedClasses.length, 1);

  const affected = plan.affectedClasses[0];
  assert.equal(affected.entry.class_name, 'SY-B');
  assert.equal(affected.entry.subject_name, 'DSA');
  assert.equal(affected.entry.start_time, '11:00');
  assert.equal(affected.entry.end_time, '12:00');
  assert.equal(affected.canRescheduleSameSlot, true);
  assert.ok(affected.recommended, 'Expected a recommended candidate');
  assert.equal(affected.recommended.newFacultyName, 'Prof. Deshmukh');
  assert.equal(affected.recommended.validation.valid, true);
  db.close();
});

test('Scenario 2 after Scenario 1: Lab 2 down rejects Lab 1 at 11–12 & Room 303, preserves earlier change', () => {
  const db = createInMemoryDb();
  const today = getTodayDate();

  // Apply Scenario 1 directly to simulate persisted updated timetable
  const deshmukh = db.prepare("SELECT id FROM faculty WHERE short_name = 'Deshmukh'").get() as { id: number };
  const patil = db.prepare("SELECT id FROM faculty WHERE short_name = 'Patil'").get() as { id: number };
  const syBDsa = getTimetableViews(db, today).find((e) => e.class_name === 'SY-B' && e.subject_name === 'DSA')!;

  db.prepare("UPDATE timetable SET faculty_id = ?, original_faculty_id = ?, status = 'modified' WHERE id = ?").run(
    deshmukh.id,
    patil.id,
    syBDsa.id
  );
  db.prepare(
    "INSERT INTO resource_availability (resource_type, resource_id, day_date, start_time, end_time, is_available, note) VALUES ('faculty', ?, ?, '11:00', '18:00', 0, 'Leave')"
  ).run(patil.id, today);

  // Now evaluate Scenario 2 against the UPDATED timetable
  const msg = 'Lab 2 computers are down today.';
  const parsed = parseDisruptionFallback(msg);
  assert.equal(parsed.resource, 'Lab 2');
  assert.equal(parsed.resourceType, 'laboratory');

  const plan = generateReschedulingPlan(db, msg, parsed, today);
  assert.equal(plan.preservedChangesCount, 1);
  assert.equal(plan.overallStatus, 'no_same_slot_solution');
  assert.equal(plan.affectedClasses.length, 1);

  const affected = plan.affectedClasses[0];
  assert.equal(affected.entry.class_name, 'SY-A');
  assert.equal(affected.entry.subject_name, 'DBMS Lab');
  assert.equal(affected.canRescheduleSameSlot, false);
  assert.equal(affected.sameSlotOptions.length, 0);

  // Must explicitly reject Lab 1 (free only 12–1) and Room 303 (not a lab)
  const lab1Rejection = affected.rejectedOptions.find((r) => r.name === 'Lab 1');
  const room303Rejection = affected.rejectedOptions.find((r) => r.name === 'Room 303');
  assert.ok(lab1Rejection, 'Lab 1 must appear in rejected options');
  assert.match(lab1Rejection.reason, /12 PM – 1 PM/);
  assert.ok(room303Rejection, 'Room 303 must appear in rejected options');
  assert.match(room303Rejection.reason, /classroom.*laboratory/i);

  // Optional time-shift alternative to 12–1 in Lab 1 with Kulkarni is valid and preserves SY-B DSA -> Deshmukh
  assert.equal(affected.hasTimeShiftAlternative, true);
  const shift = affected.timeShiftOptions[0];
  assert.equal(shift.newStartTime, '12:00');
  assert.equal(shift.newEndTime, '13:00');
  assert.equal(shift.newRoomName, 'Lab 1');
  assert.equal(shift.validation.valid, true);

  // Confirm Scenario 1 change is still preserved
  const checkSyB = getTimetableViews(db, today).find((e) => e.id === syBDsa.id)!;
  assert.equal(checkSyB.faculty_short_name, 'Deshmukh');
  assert.equal(checkSyB.status, 'modified');
  db.close();
});

test('Conflict engine strictly rejects all invalid assignments', () => {
  const db = createInMemoryDb();
  const today = getTodayDate();
  const entries = getTimetableViews(db, today);

  const lab1 = db.prepare("SELECT id FROM rooms WHERE name = 'Lab 1'").get() as { id: number };
  const room303 = db.prepare("SELECT id FROM rooms WHERE name = 'Room 303'").get() as { id: number };
  const joshi = db.prepare("SELECT id FROM faculty WHERE short_name = 'Joshi'").get() as { id: number };
  const dbmsLab = entries.find((e) => e.subject_name === 'DBMS Lab')!;
  const syADsa = entries.find((e) => e.class_name === 'SY-A' && e.subject_name === 'DSA')!;

  // 1. Lab 1 is NOT free 11–12
  const lab1At11 = validateTimetable(db, today, { timetableId: dbmsLab.id, roomId: lab1.id });
  assert.equal(lab1At11.valid, false);
  assert.equal(lab1At11.checksPerformed.availabilityCheck, 'failed');

  // 2. Room 303 is a classroom, NOT a laboratory
  const room303ForLab = validateTimetable(db, today, { timetableId: dbmsLab.id, roomId: room303.id });
  assert.equal(room303ForLab.valid, false);
  assert.equal(room303ForLab.checksPerformed.roomTypeCheck, 'failed');

  // 3. Faculty conflict: Joshi already teaches SY-B Maths at 12–1
  const joshiAt12 = checkFacultyAvailability(db, joshi.id, today, '12:00', '13:00');
  assert.equal(joshiAt12.available, false);
  assert.match(joshiAt12.reason, /Faculty conflict/i);

  // 4. Class conflict: SY-A already has DSA at 10–11
  const syAAt10 = checkClassConflict(db, syADsa.class_id, today, '10:00', '11:00');
  assert.equal(syAAt10.hasConflict, true);

  // 5. Room conflict: Room 302 is occupied at 11–12
  const room302 = db.prepare("SELECT id FROM rooms WHERE name = 'Room 302'").get() as { id: number };
  const room302At11 = checkRoomAvailability(db, room302.id, today, '11:00', '12:00');
  assert.equal(room302At11.available, false);
  assert.match(room302At11.reason, /Room conflict/i);
  db.close();
});

test('Ambiguous and incomplete inputs request clarification instead of guessing', () => {
  const ambiguousCases = [
    '',
    'Patil sir is on leave',
    'someone is unavailable today',
    'Please fix the timetable',
  ];
  for (const msg of ambiguousCases) {
    const parsed = parseDisruptionFallback(msg);
    assert.equal(parsed.ambiguous, true, `Expected ambiguity for "${msg}"`);
    assert.ok(parsed.clarificationQuestion && parsed.clarificationQuestion.length > 10);
  }
});

test('Classroom disruption: Room 302 unavailable from 12 to 1 moves SY-B Maths to Room 303', () => {
  const db = createInMemoryDb();
  const today = getTodayDate();
  const msg = 'Room 302 is unavailable from 12 to 1.';
  const parsed = parseDisruptionFallback(msg);
  assert.equal(parsed.resource, 'Room 302');
  assert.equal(parsed.unavailableFrom, '12:00');
  assert.equal(parsed.unavailableUntil, '13:00');

  const plan = generateReschedulingPlan(db, msg, parsed, today);
  assert.equal(plan.overallStatus, 'solution_available');
  assert.equal(plan.affectedClasses.length, 1);
  assert.equal(plan.affectedClasses[0].entry.subject_name, 'Maths');
  assert.equal(plan.affectedClasses[0].recommended?.newRoomName, 'Room 303');
  db.close();
});
