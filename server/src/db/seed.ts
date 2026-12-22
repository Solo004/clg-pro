import type Database from 'better-sqlite3';
import { getTodayDate } from '../config.js';

/**
 * Seeds the exact AIgnite 2026 problem statement dataset.
 *
 * Initial Timetable:
 * - 10:00–11:00 | SY-A | DSA      | Patil    | 301   (lecture)
 * - 11:00–12:00 | SY-A | DBMS Lab | Kulkarni | Lab 2 (lab)
 * - 11:00–12:00 | SY-B | DSA      | Patil    | 302   (lecture)
 * - 12:00–13:00 | SY-B | Maths    | Joshi    | 302   (lecture)
 *
 * Exact Declared Free Periods (do NOT invent availability outside these):
 * - Joshi:    10:00–12:00
 * - Deshmukh: 11:00–13:00
 * - Kulkarni: 12:00–13:00
 * - Room 303: 10:00–13:00
 * - Lab 1:    12:00–13:00
 */
export function seedDatabase(db: Database.Database, forceReset = false): void {
  const existingCount = (db.prepare('SELECT COUNT(*) as cnt FROM timetable').get() as { cnt: number }).cnt;
  if (!forceReset && existingCount > 0) {
    return;
  }

  const today = getTodayDate();

  const tx = db.transaction(() => {
    // Clear existing rows in dependency order
    db.exec(`
      DELETE FROM notifications;
      DELETE FROM rescheduling_history;
      DELETE FROM timetable;
      DELETE FROM disruptions;
      DELETE FROM resource_availability;
      DELETE FROM rooms;
      DELETE FROM subjects;
      DELETE FROM classes;
      DELETE FROM faculty;
      DELETE FROM sqlite_sequence;
    `);

    const insertFaculty = db.prepare(`
      INSERT INTO faculty (name, short_name, department, designation, email, subjects_qualified, is_active)
      VALUES (?, ?, ?, ?, ?, ?, 1)
    `);

    const patilId = Number(
      insertFaculty.run(
        'Prof. Patil',
        'Patil',
        'Computer Engineering',
        'Assistant Professor',
        'patil@rscoe.edu.in',
        'DSA, Data Structures'
      ).lastInsertRowid
    );
    const kulkarniId = Number(
      insertFaculty.run(
        'Prof. Kulkarni',
        'Kulkarni',
        'Computer Engineering',
        'Assistant Professor',
        'kulkarni@rscoe.edu.in',
        'DBMS, DBMS Lab'
      ).lastInsertRowid
    );
    const joshiId = Number(
      insertFaculty.run(
        'Prof. Joshi',
        'Joshi',
        'Computer Engineering',
        'Associate Professor',
        'joshi@rscoe.edu.in',
        'Maths, DSA'
      ).lastInsertRowid
    );
    const deshmukhId = Number(
      insertFaculty.run(
        'Prof. Deshmukh',
        'Deshmukh',
        'Computer Engineering',
        'Assistant Professor',
        'deshmukh@rscoe.edu.in',
        'DSA, DBMS, Algorithms'
      ).lastInsertRowid
    );

    const insertClass = db.prepare(`
      INSERT INTO classes (name, year, division, student_count) VALUES (?, ?, ?, ?)
    `);
    const syAId = Number(insertClass.run('SY-A', 'Second Year', 'A', 64).lastInsertRowid);
    const syBId = Number(insertClass.run('SY-B', 'Second Year', 'B', 62).lastInsertRowid);

    const insertSubject = db.prepare(`
      INSERT INTO subjects (code, name, type, department) VALUES (?, ?, ?, ?)
    `);
    const dsaId = Number(insertSubject.run('CS201', 'DSA', 'lecture', 'Computer Engineering').lastInsertRowid);
    const dbmsLabId = Number(insertSubject.run('CS204L', 'DBMS Lab', 'lab', 'Computer Engineering').lastInsertRowid);
    const mathsId = Number(insertSubject.run('BS202', 'Maths', 'lecture', 'Computer Engineering').lastInsertRowid);

    const insertRoom = db.prepare(`
      INSERT INTO rooms (name, type, capacity, building, is_operational) VALUES (?, ?, ?, ?, 1)
    `);
    const room301Id = Number(insertRoom.run('Room 301', 'classroom', 70, 'A-Wing, 3rd Floor').lastInsertRowid);
    const room302Id = Number(insertRoom.run('Room 302', 'classroom', 70, 'A-Wing, 3rd Floor').lastInsertRowid);
    const room303Id = Number(insertRoom.run('Room 303', 'classroom', 70, 'A-Wing, 3rd Floor').lastInsertRowid);
    const lab1Id = Number(insertRoom.run('Lab 1', 'laboratory', 36, 'CS Block, 2nd Floor').lastInsertRowid);
    const lab2Id = Number(insertRoom.run('Lab 2', 'laboratory', 36, 'CS Block, 2nd Floor').lastInsertRowid);

    const insertTimetable = db.prepare(`
      INSERT INTO timetable (
        class_id, subject_id, faculty_id, room_id, day_date, start_time, end_time, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'scheduled')
    `);

    insertTimetable.run(syAId, dsaId, patilId, room301Id, today, '10:00', '11:00');
    insertTimetable.run(syAId, dbmsLabId, kulkarniId, lab2Id, today, '11:00', '12:00');
    insertTimetable.run(syBId, dsaId, patilId, room302Id, today, '11:00', '12:00');
    insertTimetable.run(syBId, mathsId, joshiId, room302Id, today, '12:00', '13:00');

    // Exact free periods from the AIgnite 2026 problem statement
    const insertAvail = db.prepare(`
      INSERT INTO resource_availability (
        resource_type, resource_id, day_date, start_time, end_time, is_available, note
      ) VALUES (?, ?, ?, ?, ?, 1, ?)
    `);

    insertAvail.run('faculty', joshiId, today, '10:00', '12:00', 'Declared free period (10 AM – 12 PM)');
    insertAvail.run('faculty', deshmukhId, today, '11:00', '13:00', 'Declared free period (11 AM – 1 PM)');
    insertAvail.run('faculty', kulkarniId, today, '12:00', '13:00', 'Declared free period (12 PM – 1 PM)');
    insertAvail.run('room', room303Id, today, '10:00', '13:00', 'Declared free period (10 AM – 1 PM)');
    insertAvail.run('room', lab1Id, today, '12:00', '13:00', 'Declared free period (12 PM – 1 PM)');
  });

  tx();
}
