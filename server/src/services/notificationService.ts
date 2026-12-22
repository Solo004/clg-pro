import type { TimetableEntryView } from '../types/index.js';
import { formatSlotDisplay } from './schedulingEngine.js';

export function buildStudentNotification(params: {
  previous: TimetableEntryView;
  newFacultyName: string;
  newRoomName: string;
  newStartTime: string;
  newEndTime: string;
  actionType: 'faculty_change' | 'room_change' | 'time_shift' | 'unresolved';
}): {
  affectedClass: string;
  subject: string;
  originalTime: string;
  newTime: string;
  newFaculty: string;
  newRoom: string;
  message: string;
} {
  const { previous, newFacultyName, newRoomName, newStartTime, newEndTime, actionType } = params;
  const originalTime = formatSlotDisplay(previous.start_time, previous.end_time);
  const newTime = formatSlotDisplay(newStartTime, newEndTime);

  let message = '';
  if (actionType === 'faculty_change') {
    message = `NOTICE: ${previous.class_name} students are informed that today's ${previous.subject_name} lecture scheduled from ${originalTime} in ${previous.room_name} will now be conducted by ${newFacultyName}. Please follow the updated timetable.`;
  } else if (actionType === 'room_change') {
    message = `NOTICE: ${previous.class_name} students are informed that today's ${previous.subject_name} scheduled from ${originalTime} has been shifted to ${newRoomName}. Please follow the updated timetable.`;
  } else if (actionType === 'time_shift') {
    message = `NOTICE: ${previous.class_name} students are informed that today's ${previous.subject_name} scheduled from ${originalTime} has been shifted to ${newTime} in ${newRoomName} (${newFacultyName}). Please follow the updated timetable.`;
  } else {
    message = `NOTICE: ${previous.class_name} students are informed that today's ${previous.subject_name} scheduled from ${originalTime} in ${previous.room_name} is currently affected by a disruption with no replacement room available. Further updates will follow from the Department.`;
  }

  return {
    affectedClass: previous.class_name,
    subject: previous.subject_name,
    originalTime,
    newTime,
    newFaculty: newFacultyName,
    newRoom: newRoomName,
    message,
  };
}
