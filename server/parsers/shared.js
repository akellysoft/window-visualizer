/**
 * Shared parsing utilities.
 * Common regex patterns and helper functions used across parsers.
 */

import crypto from 'node:crypto';

/**
 * Parse a Rect from "Rect(l, t - r, b)" format.
 */
export function parseRect(text) {
  const match = text.match(/Rect\(\s*(-?\d+)\s*,\s*(-?\d+)\s*-\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/);
  if (!match) return null;
  return {
    left: parseInt(match[1], 10),
    top: parseInt(match[2], 10),
    right: parseInt(match[3], 10),
    bottom: parseInt(match[4], 10),
  };
}

/**
 * Parse a frame from "[l,t][r,b]" format.
 */
export function parseFrame(text) {
  const match = text.match(/\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]\s*\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]/);
  if (!match) return null;
  return {
    left: parseInt(match[1], 10),
    top: parseInt(match[2], 10),
    right: parseInt(match[3], 10),
    bottom: parseInt(match[4], 10),
  };
}

/**
 * Parse Insets from "Insets{left=L, top=T, right=R, bottom=B}" format.
 */
export function parseInsets(text) {
  const match = text.match(/Insets\{left=(-?\d+),\s*top=(-?\d+),\s*right=(-?\d+),\s*bottom=(-?\d+)\}/);
  if (!match) return null;
  return {
    left: parseInt(match[1], 10),
    top: parseInt(match[2], 10),
    right: parseInt(match[3], 10),
    bottom: parseInt(match[4], 10),
  };
}

/**
 * Generate a unique ID.
 */
export function generateId() {
  return crypto.randomUUID();
}
