/**
 * Logcat event parser.
 * Parses timestamped events from logcat for relayout, visibility changes,
 * insets changes, focus changes, and layer changes.
 */

import { generateId } from './shared.js';

// WindowManager Relayout:
// "11-25 11:41:10.501  1000  2458  7562 I WindowManager: Relayout Window{5c9d3a4 u0 StatusBar}: viewVisibility=0 req=1080x1 ty=2000 d0"
const WM_RELAYOUT_RE = /^(\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3}).*I\s+WindowManager:\s+Relayout\s+Window\{(\w+)\s+u\d+\s+(.+?)\}:\s+viewVisibility=(\d+)\s+req=(\d+)x(\d+)\s+ty=(\w+)\s+d(\d+)/;

// VRI Relayout returned:
// "I VRI[StatusBar]@d8cf072: Relayout returned: old=(0,0,1080,84) new=(0,0,1080,1)"
const VRI_RELAYOUT_RE = /^(\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3}).*VRI\[(.+?)\]@\w+:\s+Relayout returned:\s+old=\((-?\d+),(-?\d+),(-?\d+),(-?\d+)\)\s+new=\((-?\d+),(-?\d+),(-?\d+),(-?\d+)\)/;

// InsetsController state change:
// "InsetsController: onStateChanged: host=StatusBar, ..."
const INSETS_CHANGE_RE = /^(\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3}).*InsetsController:\s+onStateChanged:\s+host=(\w+)/;

// WindowManager focus change:
// "I WindowManager: Changing focus from Window{...} to Window{...}"
const FOCUS_CHANGE_RE = /^(\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3}).*WindowManager:\s+Changing focus from\s+Window\{(\w+)\s+u\d+\s+([^}]+)\}\s+to\s+Window\{(\w+)\s+u\d+\s+([^}]+)\}/;

// SurfaceFlinger layer added/removed:
// "SurfaceFlinger: BufferLayer createSurf ..." or "SurfaceFlinger: Destroying surface ..."
const LAYER_CREATE_RE = /^(\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3}).*SurfaceFlinger:.*(?:createSurf|Added Layer)\s+(.+)/;
const LAYER_DESTROY_RE = /^(\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3}).*SurfaceFlinger:.*(?:Destroying surface|Removed Layer)\s+(.+)/;

/**
 * Parse a timestamp string "MM-DD HH:MM:SS.mmm" to a relative millisecond value.
 * Since the year is not in the logcat format, we use a relative timestamp.
 */
function parseTimestamp(ts) {
  const match = ts.match(/(\d{2})-(\d{2})\s+(\d{2}):(\d{2}):(\d{2})\.(\d{3})/);
  if (!match) return 0;
  const month = parseInt(match[1], 10);
  const day = parseInt(match[2], 10);
  const hour = parseInt(match[3], 10);
  const minute = parseInt(match[4], 10);
  const second = parseInt(match[5], 10);
  const ms = parseInt(match[6], 10);
  // Use Date with current year for relative ordering
  const d = new Date();
  d.setMonth(month - 1, day);
  d.setHours(hour, minute, second, ms);
  return d.getTime();
}

/**
 * Parse a single logcat line into a TimelineEvent.
 * Returns null if the line doesn't match any known pattern.
 */
export function parseLogcatLine(line) {
  let match;

  // WindowManager Relayout
  match = WM_RELAYOUT_RE.exec(line);
  if (match) {
    const timestamp = parseTimestamp(match[1]);
    const visibility = parseInt(match[4], 10);
    return {
      id: generateId(),
      timestamp,
      type: 'relayout',
      windowName: match[3],
      summary: `Relayout ${match[3]}: vis=${visibility} req=${match[5]}x${match[6]} ty=${match[7]}`,
      details: {
        windowHash: match[2],
        windowName: match[3],
        viewVisibility: visibility,
        requestedSize: { width: parseInt(match[5], 10), height: parseInt(match[6], 10) },
        windowType: match[7],
        displayId: parseInt(match[8], 10),
      },
    };
  }

  // VRI Relayout returned
  match = VRI_RELAYOUT_RE.exec(line);
  if (match) {
    const timestamp = parseTimestamp(match[1]);
    return {
      id: generateId(),
      timestamp,
      type: 'relayout',
      windowName: match[2],
      summary: `Relayout ${match[2]}: old=(${match[3]},${match[4]},${match[5]},${match[6]}) new=(${match[7]},${match[8]},${match[9]},${match[10]})`,
      details: {
        windowName: match[2],
        oldFrame: { left: parseInt(match[3], 10), top: parseInt(match[4], 10), right: parseInt(match[5], 10), bottom: parseInt(match[6], 10) },
        newFrame: { left: parseInt(match[7], 10), top: parseInt(match[8], 10), right: parseInt(match[9], 10), bottom: parseInt(match[10], 10) },
      },
    };
  }

  // InsetsController change
  match = INSETS_CHANGE_RE.exec(line);
  if (match) {
    return {
      id: generateId(),
      timestamp: parseTimestamp(match[1]),
      type: 'insets_change',
      windowName: match[2],
      summary: `Insets changed for ${match[2]}`,
      details: { host: match[2], raw: line },
    };
  }

  // Focus change
  match = FOCUS_CHANGE_RE.exec(line);
  if (match) {
    return {
      id: generateId(),
      timestamp: parseTimestamp(match[1]),
      type: 'focus_change',
      windowName: match[5],
      summary: `Focus: ${match[3]} -> ${match[5]}`,
      details: {
        fromHash: match[2],
        fromName: match[3],
        toHash: match[4],
        toName: match[5],
      },
    };
  }

  // Layer created
  match = LAYER_CREATE_RE.exec(line);
  if (match) {
    return {
      id: generateId(),
      timestamp: parseTimestamp(match[1]),
      type: 'layer_change',
      layerName: match[2].trim(),
      summary: `Layer created: ${match[2].trim()}`,
      details: { action: 'created', layerName: match[2].trim() },
    };
  }

  // Layer destroyed
  match = LAYER_DESTROY_RE.exec(line);
  if (match) {
    return {
      id: generateId(),
      timestamp: parseTimestamp(match[1]),
      type: 'layer_change',
      layerName: match[2].trim(),
      summary: `Layer destroyed: ${match[2].trim()}`,
      details: { action: 'destroyed', layerName: match[2].trim() },
    };
  }

  return null;
}

/**
 * Parse multiple logcat lines into TimelineEvents.
 */
export function parseLogcatLines(text) {
  const lines = text.split('\n');
  const events = [];
  for (const line of lines) {
    const event = parseLogcatLine(line.trim());
    if (event) events.push(event);
  }
  return events.sort((a, b) => a.timestamp - b.timestamp);
}
