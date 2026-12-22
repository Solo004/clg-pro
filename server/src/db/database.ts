import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { config } from '../config.js';
import { seedDatabase } from './seed.js';

let dbInstance: Database.Database | null = null;

export function createSchema(db: Database.Database): void {
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS faculty (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      short_name TEXT NOT NULL,
      department TEXT NOT NULL,
      designation TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      subjects_qualified TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      year TEXT NOT NULL,
      division TEXT NOT NULL,
      student_count INTEGER NOT NULL DEFAULT 60
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('lecture', 'lab')),
      department TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL CHECK (type IN ('classroom', 'laboratory')),
      capacity INTEGER NOT NULL DEFAULT 60,
      building TEXT NOT NULL,
      is_operational INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS resource_availability (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resource_type TEXT NOT NULL CHECK (resource_type IN ('faculty', 'room')),
      resource_id INTEGER NOT NULL,
      day_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      is_available INTEGER NOT NULL CHECK (is_available IN (0, 1)),
      note TEXT
    );

    CREATE TABLE IF NOT EXISTS disruptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      raw_message TEXT NOT NULL,
      parsed_json TEXT NOT NULL,
      ai_source TEXT NOT NULL CHECK (ai_source IN ('gemini', 'fallback')),
      resource_type TEXT,
      resource_id INTEGER,
      resource_name TEXT,
      unavailable_from TEXT,
      unavailable_until TEXT,
      reason TEXT,
      status TEXT NOT NULL CHECK (status IN ('pending', 'resolved', 'unresolved', 'clarification_needed')),
      clarification_question TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS timetable (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL,
      subject_id INTEGER NOT NULL,
      faculty_id INTEGER NOT NULL,
      room_id INTEGER NOT NULL,
      day_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'modified', 'conflict', 'cancelled')),
      original_faculty_id INTEGER,
      original_room_id INTEGER,
      original_start_time TEXT,
      original_end_time TEXT,
      disruption_id INTEGER,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (class_id) REFERENCES classes(id),
      FOREIGN KEY (subject_id) REFERENCES subjects(id),
      FOREIGN KEY (faculty_id) REFERENCES faculty(id),
      FOREIGN KEY (room_id) REFERENCES rooms(id),
      FOREIGN KEY (original_faculty_id) REFERENCES faculty(id),
      FOREIGN KEY (original_room_id) REFERENCES rooms(id),
      FOREIGN KEY (disruption_id) REFERENCES disruptions(id)
    );

    CREATE TABLE IF NOT EXISTS rescheduling_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      disruption_id INTEGER,
      timetable_id INTEGER NOT NULL,
      action_type TEXT NOT NULL,
      previous_state_json TEXT NOT NULL,
      new_state_json TEXT NOT NULL,
      reason TEXT NOT NULL,
      applied_by TEXT NOT NULL DEFAULT 'Timetable Coordinator',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (disruption_id) REFERENCES disruptions(id),
      FOREIGN KEY (timetable_id) REFERENCES timetable(id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      disruption_id INTEGER,
      timetable_id INTEGER,
      affected_class TEXT NOT NULL,
      subject TEXT NOT NULL,
      original_time TEXT NOT NULL,
      new_time TEXT NOT NULL,
      new_faculty TEXT NOT NULL,
      new_room TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (disruption_id) REFERENCES disruptions(id),
      FOREIGN KEY (timetable_id) REFERENCES timetable(id)
    );

    CREATE INDEX IF NOT EXISTS idx_timetable_date_time ON timetable(day_date, start_time, end_time);
    CREATE INDEX IF NOT EXISTS idx_availability_lookup ON resource_availability(resource_type, resource_id, day_date);
  `);
}

export function getDb(): Database.Database {
  if (dbInstance) {
    return dbInstance;
  }

  const dir = path.dirname(config.dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(config.dbPath);
  createSchema(db);
  seedDatabase(db, false);
  dbInstance = db;
  return db;
}

export function createInMemoryDb(): Database.Database {
  const db = new Database(':memory:');
  createSchema(db);
  seedDatabase(db, true);
  return db;
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
