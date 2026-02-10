import type { TimelineEvent } from "@/types/timelineTypes";
import { generateId } from "./shared";

const WM_RELAYOUT_RE = /^(\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}).*I WindowManager: Relayout Window\{(\w+) u\d+ (.+?)\}: viewVisibility=(\d+) req=(\d+)x(\d+) ty=(\w+) d(\d+)/;
const VRI_RELAYOUT_RE = /^(\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}).*VRI\[(.+?)\]@\w+: Relayout returned: old=\((-?\d+),(-?\d+),(-?\d+),(-?\d+)\) new=\((-?\d+),(-?\d+),(-?\d+),(-?\d+)\)/;

/**
 * Parse a timestamp string like "01-29 00:44:16.826" into a pseudo-epoch ms value.
 * Since dumpstate doesn't include the year, we use a relative offset.
 */
function parseTimestamp(ts: string): number {
  const match = /(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})\.(\d{3})/.exec(ts);
  if (!match) return 0;
  const month = Number(match[1]) - 1;
  const day = Number(match[2]);
  const hours = Number(match[3]);
  const minutes = Number(match[4]);
  const seconds = Number(match[5]);
  const millis = Number(match[6]);
  const date = new Date(2026, month, day, hours, minutes, seconds, millis);
  return date.getTime();
}

/**
 * Parse logcat lines for WindowManager relayout events.
 */
export function parseRelayoutEvents(lines: string[]): TimelineEvent[] {
  const events: TimelineEvent[] = [];

  for (const line of lines) {
    const wmMatch = WM_RELAYOUT_RE.exec(line);
    if (wmMatch) {
      const timestamp = parseTimestamp(wmMatch[1]);
      events.push({
        id: generateId(),
        timestamp,
        type: "relayout",
        windowName: wmMatch[3],
        summary: `Relayout ${wmMatch[3]}: visibility=${wmMatch[4]} req=${wmMatch[5]}x${wmMatch[6]} type=${wmMatch[7]}`,
        details: {
          windowHash: wmMatch[2],
          viewVisibility: Number(wmMatch[4]),
          requestedWidth: Number(wmMatch[5]),
          requestedHeight: Number(wmMatch[6]),
          windowType: wmMatch[7],
          displayId: Number(wmMatch[8]),
        },
      });
      continue;
    }

    const vriMatch = VRI_RELAYOUT_RE.exec(line);
    if (vriMatch) {
      const timestamp = parseTimestamp(vriMatch[1]);
      events.push({
        id: generateId(),
        timestamp,
        type: "relayout",
        windowName: vriMatch[2],
        summary: `Relayout returned ${vriMatch[2]}: old=(${vriMatch[3]},${vriMatch[4]},${vriMatch[5]},${vriMatch[6]}) new=(${vriMatch[7]},${vriMatch[8]},${vriMatch[9]},${vriMatch[10]})`,
        details: {
          oldFrame: {
            left: Number(vriMatch[3]),
            top: Number(vriMatch[4]),
            right: Number(vriMatch[5]),
            bottom: Number(vriMatch[6]),
          },
          newFrame: {
            left: Number(vriMatch[7]),
            top: Number(vriMatch[8]),
            right: Number(vriMatch[9]),
            bottom: Number(vriMatch[10]),
          },
        },
      });
    }
  }

  return events.sort((a, b) => a.timestamp - b.timestamp);
}
