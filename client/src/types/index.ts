export type ResourceType = 'faculty' | 'classroom' | 'laboratory';
export type TimetableStatus = 'scheduled' | 'modified' | 'conflict' | 'cancelled';
export type AiSource = 'gemini' | 'fallback';

export interface TimetableEntry {
  id: number;
  class_id: number;
  class_name: string;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  subject_type: 'lecture' | 'lab';
  faculty_id: number;
  faculty_name: string;
  faculty_short_name: string;
  room_id: number;
  room_name: string;
  room_type: 'classroom' | 'laboratory';
  day_date: string;
  start_time: string;
  end_time: string;
  status: TimetableStatus;
  original_faculty_id: number | null;
  original_faculty_name: string | null;
  original_room_id: number | null;
  original_room_name: string | null;
  original_start_time: string | null;
  original_end_time: string | null;
  disruption_id: number | null;
  updated_at: string;
}

export interface ConflictDetail {
  type: 'faculty' | 'class' | 'room' | 'room_type' | 'availability';
  severity: 'error';
  message: string;
  resourceName?: string;
  slot?: string;
}

export interface ValidationResult {
  valid: boolean;
  conflicts: ConflictDetail[];
  checksPerformed: {
    facultyConflictCheck: 'passed' | 'failed';
    classConflictCheck: 'passed' | 'failed';
    roomConflictCheck: 'passed' | 'failed';
    roomTypeCheck: 'passed' | 'failed';
    availabilityCheck: 'passed' | 'failed';
  };
}

export interface ParsedDisruption {
  resource: string | null;
  resourceType: ResourceType | null;
  unavailableFrom: string | null;
  unavailableUntil: string | null;
  reason: string;
  affectedClasses: string[];
  ambiguous: boolean;
  clarificationQuestion: string | null;
  confidence: number;
  aiSource: AiSource;
  aiNotice?: string;
}

export interface ReplacementCandidate {
  id: string;
  kind: 'same_slot_faculty' | 'same_slot_room' | 'time_shift';
  isRecommended: boolean;
  timetableId: number;
  newFacultyId: number;
  newFacultyName: string;
  newRoomId: number;
  newRoomName: string;
  newRoomType: 'classroom' | 'laboratory';
  newStartTime: string;
  newEndTime: string;
  availabilityWindow: string;
  reason: string;
  score: number;
  validation: ValidationResult;
}

export interface RejectedCandidate {
  name: string;
  type: ResourceType;
  reason: string;
  declaredFreeWindow: string;
}

export interface AffectedClassPlan {
  entry: TimetableEntry;
  disruptionReason: string;
  canRescheduleSameSlot: boolean;
  hasTimeShiftAlternative: boolean;
  statusLabel: string;
  summary: string;
  recommended: ReplacementCandidate | null;
  sameSlotOptions: ReplacementCandidate[];
  timeShiftOptions: ReplacementCandidate[];
  rejectedOptions: RejectedCandidate[];
}

export interface ReschedulingPlan {
  disruptionId?: number;
  dayDate: string;
  rawMessage: string;
  parsed: ParsedDisruption;
  detectedResource: {
    id: number | null;
    name: string;
    type: ResourceType;
  } | null;
  affectedClasses: AffectedClassPlan[];
  overallStatus:
    | 'solution_available'
    | 'partial_solution'
    | 'no_same_slot_solution'
    | 'no_classes_affected'
    | 'clarification_needed';
  headline: string;
  explanation: string;
  preservedChangesCount: number;
  previousDisruptionsCount: number;
  currentTimetableValidation: ValidationResult;
}

export interface HistoryRecord {
  id: number;
  disruption_id: number | null;
  timetable_id: number;
  action_type: string;
  previous_state: {
    class_name?: string;
    subject_name?: string;
    faculty_name?: string;
    room_name?: string;
    start_time?: string;
    end_time?: string;
    status?: string;
  };
  new_state: {
    class_name?: string;
    subject_name?: string;
    faculty_name?: string;
    room_name?: string;
    start_time?: string;
    end_time?: string;
    status?: string;
  };
  reason: string;
  applied_by: string;
  created_at: string;
  raw_message?: string | null;
  ai_source?: string | null;
}

export interface NotificationRecord {
  id: number;
  disruption_id: number | null;
  timetable_id: number | null;
  affected_class: string;
  subject: string;
  original_time: string;
  new_time: string;
  new_faculty: string;
  new_room: string;
  message: string;
  created_at: string;
}

export interface AiStatus {
  configured: boolean;
  model: string;
  provider: string;
}

export interface AvailabilityWindow {
  id?: number;
  start_time: string;
  end_time: string;
  is_available: number;
  note: string | null;
}

export interface DashboardData {
  date: string;
  stats: {
    totalClassesToday: number;
    totalFaculty: number;
    availableFaculty: number;
    totalRooms: number;
    totalClassrooms: number;
    totalLabs: number;
    affectedClasses: number;
    unresolvedConflicts: number;
    resolvedDisruptions: number;
    totalDisruptions: number;
  };
  aiStatus: AiStatus;
  validation: ValidationResult;
  timetable: TimetableEntry[];
  recentChanges: HistoryRecord[];
  recentNotifications: NotificationRecord[];
  facultyOverview: Array<{
    id: number;
    name: string;
    shortName: string;
    designation: string;
    classesToday: number;
    freePeriods: AvailabilityWindow[];
    unavailableBlocks: AvailabilityWindow[];
    status: 'available' | 'partially_unavailable';
  }>;
  slotDistribution: Array<{
    slot: string;
    Scheduled: number;
    Modified: number;
    Conflict: number;
    Total: number;
  }>;
}

export interface ResourcesData {
  date: string;
  faculty: Array<{
    id: number;
    name: string;
    short_name: string;
    department: string;
    designation: string;
    email: string;
    subjects_qualified: string;
    freePeriods: AvailabilityWindow[];
    unavailableBlocks: AvailabilityWindow[];
    assignments: TimetableEntry[];
  }>;
  rooms: Array<{
    id: number;
    name: string;
    type: 'classroom' | 'laboratory';
    capacity: number;
    building: string;
    is_operational: number;
    freePeriods: AvailabilityWindow[];
    unavailableBlocks: AvailabilityWindow[];
    assignments: TimetableEntry[];
  }>;
  classes: Array<{ id: number; name: string; year: string; division: string; student_count: number }>;
  subjects: Array<{ id: number; code: string; name: string; type: 'lecture' | 'lab'; department: string }>;
}

export type AppPage =
  | 'dashboard'
  | 'timetable'
  | 'disruption'
  | 'history'
  | 'notifications'
  | 'resources';
