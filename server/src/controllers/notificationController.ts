import type { Request, Response } from 'express';
import { getDb } from '../db/database.js';

export function listNotifications(_req: Request, res: Response): void {
  const db = getDb();
  const notifications = db.prepare('SELECT * FROM notifications ORDER BY created_at DESC, id DESC').all();
  res.json({ notifications });
}

export function deleteNotification(req: Request, res: Response): void {
  const db = getDb();
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid notification id.' });
    return;
  }
  const info = db.prepare('DELETE FROM notifications WHERE id = ?').run(id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  res.json({ message: 'Notification deleted.' });
}
