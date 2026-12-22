import { Router } from 'express';
import { getDashboard } from '../controllers/dashboardController.js';
import {
  analyzeDisruption,
  applyDisruptionPlan,
  listDisruptions,
  markDisruptionUnresolved,
} from '../controllers/disruptionController.js';
import { deleteNotification, listNotifications } from '../controllers/notificationController.js';
import { listResources } from '../controllers/resourceController.js';
import {
  createTimetableEntry,
  getTimetableHistory,
  listTimetable,
  resetTimetableDemo,
} from '../controllers/timetableController.js';
import { getAiStatus } from '../services/aiService.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'ClassRescue API', ai: getAiStatus(), timestamp: new Date().toISOString() });
});

router.get('/dashboard', getDashboard);

router.get('/timetable', listTimetable);
router.post('/timetable', createTimetableEntry);
router.get('/timetable/history', getTimetableHistory);
router.post('/timetable/reset', resetTimetableDemo);

router.get('/disruptions', listDisruptions);
router.post('/disruptions/analyze', analyzeDisruption);
router.post('/disruptions/apply', applyDisruptionPlan);
router.post('/disruptions/unresolved', markDisruptionUnresolved);

router.get('/resources', listResources);

router.get('/notifications', listNotifications);
router.delete('/notifications/:id', deleteNotification);

export default router;
