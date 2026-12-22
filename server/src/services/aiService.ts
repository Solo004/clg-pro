import { config } from '../config.js';
import type { ParsedDisruption, ResourceType } from '../types/index.js';

const SYSTEM_PROMPT = `You are ClassRescue's natural-language disruption parser for JSPM's Rajarshi Shahu College of Engineering (Department of Computer Engineering).

Your ONLY job is to extract structured disruption information from a coordinator's message into strict JSON.
Do NOT invent timetable replacements or availability.

Known directory of resources (canonical names):
- Faculty: Patil, Kulkarni, Joshi, Deshmukh
- Classrooms: Room 301, Room 302, Room 303
- Laboratories: Lab 1, Lab 2

Academic day bounds: 10:00 to 13:00 (24-hour HH:MM format).
When a message says "today", "down today", "not working", "on leave today", or omits a start time for a clear equipment failure, use unavailableFrom: "10:00", unavailableUntil: "end_of_day".
When a message says "after 11", "from 11", "post 11", "11 AM onwards", use unavailableFrom: "11:00", unavailableUntil: "end_of_day".
When a message says "from 12 to 1" or "12-1", use unavailableFrom: "12:00", unavailableUntil: "13:00".
NOTE on college hours: numbers like "1", "2", "3", "4" in daytime timetable context usually mean PM (e.g., "12 to 1" => 12:00 to 13:00).

If the message is ambiguous (e.g., missing WHO/WHAT is unavailable, or missing WHEN a faculty member is unavailable when not stating "today"), set "ambiguous": true and provide a helpful "clarificationQuestion".

Return ONLY valid JSON with this exact shape:
{
  "resource": "Patil" | "Kulkarni" | "Joshi" | "Deshmukh" | "Room 301" | "Room 302" | "Room 303" | "Lab 1" | "Lab 2" | string | null,
  "resourceType": "faculty" | "classroom" | "laboratory" | null,
  "unavailableFrom": "HH:MM" | null,
  "unavailableUntil": "HH:MM" | "end_of_day" | null,
  "reason": string,
  "affectedClasses": [],
  "ambiguous": boolean,
  "clarificationQuestion": string | null,
  "confidence": number
}`;

function normalizeHourTo24(hour: number, meridiem?: string): number {
  const m = meridiem?.toLowerCase();
  if (m === 'pm' && hour < 12) return hour + 12;
  if (m === 'am' && hour === 12) return 0;
  if (!m && hour >= 1 && hour <= 6) return hour + 12;
  return hour;
}

function formatHHMM(hour: number, minute = 0): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/**
 * Clearly labeled deterministic fallback parser used when GEMINI_API_KEY is not configured
 * or when the Gemini API request fails. Never pretends to be an AI API call.
 */
export function parseDisruptionFallback(message: string, notice?: string): ParsedDisruption {
  const raw = message.trim();
  const lower = raw.toLowerCase();

  if (!raw || raw.length < 4) {
    return {
      resource: null,
      resourceType: null,
      unavailableFrom: null,
      unavailableUntil: null,
      reason: 'Unspecified',
      affectedClasses: [],
      ambiguous: true,
      clarificationQuestion:
        'Please describe the disruption with the faculty member or room name and time window (for example: "Patil sir is on leave after 11 AM" or "Lab 2 computers are down today").',
      confidence: 0,
      aiSource: 'fallback',
      aiNotice: notice || 'Using deterministic fallback parser (GEMINI_API_KEY not configured).',
    };
  }

  // Match resource
  let resource: string | null = null;
  let resourceType: ResourceType | null = null;

  const facultyMatch = lower.match(/\b(patil|kulkarni|joshi|deshmukh)\b/);
  const labMatch = lower.match(/\blab\s*[-#]?\s*([1-9]\d*)\b/);
  const roomMatch = lower.match(/\b(?:room|classroom|rm)\s*[-#]?\s*(\d{3})\b/) || lower.match(/\b(30[1-9])\b/);

  if (facultyMatch) {
    const cap = facultyMatch[1][0].toUpperCase() + facultyMatch[1].slice(1);
    resource = cap;
    resourceType = 'faculty';
  } else if (labMatch) {
    resource = `Lab ${labMatch[1]}`;
    resourceType = 'laboratory';
  } else if (roomMatch) {
    resource = `Room ${roomMatch[1]}`;
    resourceType = 'classroom';
  }

  // Detect reason
  let reason = 'Unavailable';
  if (/computer|pc|system|hardware|projector|ac\b|power|electric|network|internet|wifi|down|not working|broken|maintenance|repair/.test(lower)) {
    if (/computer|pc|system/.test(lower)) reason = 'Computers not working';
    else if (/projector/.test(lower)) reason = 'Projector malfunction';
    else if (/maintenance|repair/.test(lower)) reason = 'Maintenance';
    else reason = 'Equipment / Room down';
  } else if (/leave|absent|sick|medical|unwell|emergency|vacation|out of station/.test(lower)) {
    if (/sick|medical|unwell/.test(lower)) reason = 'Medical leave';
    else if (/emergency/.test(lower)) reason = 'Emergency leave';
    else reason = 'Leave';
  } else if (/meeting|seminar|workshop|exam|duty|conference/.test(lower)) {
    reason = 'Official meeting / duty';
  }

  // Parse time window
  let unavailableFrom: string | null = null;
  let unavailableUntil: string | null = null;

  // Range: "from 12 to 1", "11-12", "between 11 am and 1 pm"
  const rangeRegex =
    /(?:from|between)?\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|until|till|-|–|and)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i;
  const rangeMatch = lower.match(rangeRegex);

  // After / post / from / starting at / onwards
  const afterRegex =
    /(?:after|post|from|starting(?:\s+at)?|since|beyond)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i;
  const onwardsRegex = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:onwards|onward)/i;
  const beforeRegex = /(?:before|until|till)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i;
  const fullDayRegex = /\b(today|whole day|all day|full day|entire day|not working|computers? (?:are )?(?:down|not working|broken)|out of order)\b/i;

  if (rangeMatch && !/\broom\s*30[1-9]/.test(rangeMatch[0])) {
    const h1 = normalizeHourTo24(Number(rangeMatch[1]), rangeMatch[3] || rangeMatch[6]);
    const m1 = Number(rangeMatch[2] || 0);
    const h2 = normalizeHourTo24(Number(rangeMatch[4]), rangeMatch[6]);
    const m2 = Number(rangeMatch[5] || 0);
    unavailableFrom = formatHHMM(h1, m1);
    unavailableUntil = formatHHMM(h2, m2);
  } else if (afterRegex.test(lower)) {
    const m = lower.match(afterRegex)!;
    const h = normalizeHourTo24(Number(m[1]), m[3]);
    unavailableFrom = formatHHMM(h, Number(m[2] || 0));
    unavailableUntil = 'end_of_day';
  } else if (onwardsRegex.test(lower)) {
    const m = lower.match(onwardsRegex)!;
    const h = normalizeHourTo24(Number(m[1]), m[3]);
    unavailableFrom = formatHHMM(h, Number(m[2] || 0));
    unavailableUntil = 'end_of_day';
  } else if (beforeRegex.test(lower)) {
    const m = lower.match(beforeRegex)!;
    const h = normalizeHourTo24(Number(m[1]), m[3]);
    unavailableFrom = '10:00';
    unavailableUntil = formatHHMM(h, Number(m[2] || 0));
  } else if (fullDayRegex.test(lower)) {
    unavailableFrom = '10:00';
    unavailableUntil = 'end_of_day';
  }

  // Handle explicit ambiguity
  if (!resource) {
    return {
      resource: null,
      resourceType: null,
      unavailableFrom,
      unavailableUntil,
      reason,
      affectedClasses: [],
      ambiguous: true,
      clarificationQuestion:
        'Which faculty member, classroom, or laboratory is affected? (Known resources: Patil, Kulkarni, Joshi, Deshmukh, Room 301–303, Lab 1, Lab 2)',
      confidence: 0.25,
      aiSource: 'fallback',
      aiNotice: notice || 'Using deterministic fallback parser (GEMINI_API_KEY not configured).',
    };
  }

  if (!unavailableFrom) {
    // Check if the message is truly just vague like "Patil sir is on leave" or "Room 301 issue"
    return {
      resource,
      resourceType,
      unavailableFrom: null,
      unavailableUntil: null,
      reason,
      affectedClasses: [],
      ambiguous: true,
      clarificationQuestion: `You mentioned ${resource} (${reason.toLowerCase()}), but didn't specify the time period. Is ${resource} unavailable for the whole day today, after a specific time (e.g., after 11 AM), or during a range (e.g., 12 to 1)?`,
      confidence: 0.45,
      aiSource: 'fallback',
      aiNotice: notice || 'Using deterministic fallback parser (GEMINI_API_KEY not configured).',
    };
  }

  // Double-check vague faculty mention without clear disruption intent
  const hasIntent = /leave|unavail|cannot|can't|won't|not available|not working|down|broken|absent|busy|meeting|sick|issue|maintenance|closed|occupied/.test(
    lower
  );
  if (!hasIntent) {
    return {
      resource,
      resourceType,
      unavailableFrom,
      unavailableUntil,
      reason,
      affectedClasses: [],
      ambiguous: true,
      clarificationQuestion: `Please confirm whether ${resource} is unavailable from ${unavailableFrom} (${unavailableUntil === 'end_of_day' ? 'end of day' : unavailableUntil}), and briefly mention the reason.`,
      confidence: 0.5,
      aiSource: 'fallback',
      aiNotice: notice || 'Using deterministic fallback parser (GEMINI_API_KEY not configured).',
    };
  }

  return {
    resource,
    resourceType,
    unavailableFrom,
    unavailableUntil: unavailableUntil || 'end_of_day',
    reason,
    affectedClasses: [],
    ambiguous: false,
    clarificationQuestion: null,
    confidence: 0.88,
    aiSource: 'fallback',
    aiNotice: notice || 'Using deterministic fallback parser (GEMINI_API_KEY not configured).',
  };
}

function extractJsonObject(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    return text.slice(start, end + 1);
  }
  return text.trim();
}

/**
 * Parses a natural-language disruption message using Google Gemini REST API when configured.
 * Falls back transparently to the clearly labeled deterministic parser if the API key is missing or fails.
 */
export async function parseDisruptionMessage(message: string): Promise<ParsedDisruption> {
  if (!config.geminiApiKey) {
    return parseDisruptionFallback(
      message,
      'Gemini API key not configured — analyzed with ClassRescue deterministic fallback parser.'
    );
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      config.geminiModel
    )}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: `Disruption message: "${message}"` }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Gemini API HTTP ${response.status}: ${errText.slice(0, 180)}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('Empty response returned from Gemini API.');
    }

    const parsed = JSON.parse(extractJsonObject(rawText)) as Partial<ParsedDisruption>;
    return {
      resource: parsed.resource ?? null,
      resourceType: parsed.resourceType ?? null,
      unavailableFrom: parsed.unavailableFrom ?? null,
      unavailableUntil: parsed.unavailableUntil ?? null,
      reason: parsed.reason || 'Unavailable',
      affectedClasses: Array.isArray(parsed.affectedClasses) ? parsed.affectedClasses : [],
      ambiguous: Boolean(parsed.ambiguous),
      clarificationQuestion: parsed.clarificationQuestion ?? null,
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.9,
      aiSource: 'gemini',
      aiNotice: `Analyzed with Gemini AI (${config.geminiModel}). All recommendations independently verified by the deterministic scheduling engine.`,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Unknown API error';
    return parseDisruptionFallback(
      message,
      `Gemini API unavailable (${errMsg}) — fell back to ClassRescue deterministic parser.`
    );
  }
}

export function getAiStatus(): { configured: boolean; model: string; provider: string } {
  return {
    configured: Boolean(config.geminiApiKey),
    model: config.geminiApiKey ? config.geminiModel : 'deterministic-fallback',
    provider: config.geminiApiKey ? 'Google Gemini API' : 'Deterministic Fallback Parser',
  };
}
