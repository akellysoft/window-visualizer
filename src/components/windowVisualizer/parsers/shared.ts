import type { Rect } from "@/types/insets";

/** Parse Rect from "Rect(l, t - r, b)" format */
export function parseRect(text: string): Rect | null {
  const match = /Rect\(\s*(-?\d+)\s*,\s*(-?\d+)\s*-\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/.exec(text);
  if (!match) return null;
  return { left: Number(match[1]), top: Number(match[2]), right: Number(match[3]), bottom: Number(match[4]) };
}

/** Parse Rect from "[l,t][r,b]" frame format */
export function parseFrameRect(text: string): Rect | null {
  const match = /\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]\s*\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]/.exec(text);
  if (!match) return null;
  return { left: Number(match[1]), top: Number(match[2]), right: Number(match[3]), bottom: Number(match[4]) };
}

/** Parse bounds from "{l,t,r,b}" format used in composition list */
export function parseBounds(text: string): Rect | null {
  const match = /\{(-?\d+),(-?\d+),(-?\d+),(-?\d+)\}/.exec(text);
  if (!match) return null;
  return { left: Number(match[1]), top: Number(match[2]), right: Number(match[3]), bottom: Number(match[4]) };
}

/** Parse Rect from "l t r b" display frame format in HWC table */
export function parseSpacedRect(text: string): Rect | null {
  const match = /(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)/.exec(text.trim());
  if (!match) return null;
  return { left: Number(match[1]), top: Number(match[2]), right: Number(match[3]), bottom: Number(match[4]) };
}

/** Parse float-based source crop from "l.0 t.0 r.0 b.0" format */
export function parseFloatRect(text: string): Rect | null {
  const match = /(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)/.exec(text.trim());
  if (!match) return null;
  return {
    left: Math.round(Number(match[1])),
    top: Math.round(Number(match[2])),
    right: Math.round(Number(match[3])),
    bottom: Math.round(Number(match[4])),
  };
}

/** Parse Insets{left=N, top=N, right=N, bottom=N} */
export function parseInsets(text: string): { left: number; top: number; right: number; bottom: number } | null {
  const left = /left=(-?\d+)/.exec(text);
  const top = /top=(-?\d+)/.exec(text);
  const right = /right=(-?\d+)/.exec(text);
  const bottom = /bottom=(-?\d+)/.exec(text);
  if (!left || !top || !right || !bottom) return null;
  return { left: Number(left[1]), top: Number(top[1]), right: Number(right[1]), bottom: Number(bottom[1]) };
}

/**
 * Extract a section of lines from text between a start marker and an end condition.
 * Returns the lines from startMarker (+ startOffset) until endCondition matches.
 */
export function extractSection(
  lines: string[],
  startMarker: string | RegExp,
  endCondition: string | RegExp | ((line: string) => boolean),
  startOffset = 0,
): string[] {
  let startIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    if (typeof startMarker === "string" ? lines[i].includes(startMarker) : startMarker.test(lines[i])) {
      startIndex = i + startOffset;
      break;
    }
  }
  if (startIndex === -1) return [];

  const result: string[] = [];
  for (let i = startIndex; i < lines.length; i++) {
    const line = lines[i];
    if (i > startIndex) {
      if (typeof endCondition === "string" && line.includes(endCondition)) break;
      if (endCondition instanceof RegExp && endCondition.test(line)) break;
      if (typeof endCondition === "function" && endCondition(line)) break;
    }
    result.push(line);
  }
  return result;
}

/** Count indentation depth for hierarchy tree parsing */
export function measureIndent(line: string): number {
  const match = /^([\s│├└─]+)/.exec(line);
  return match ? match[1].length : 0;
}

/** Generate a simple unique ID */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
