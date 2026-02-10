/**
 * Top-level dumpstate file sectioner and parser.
 * Splits dumpstate file into named sections and invokes targeted parsers.
 */

import { parseSurfaceFlingerDump } from './surfaceFlingerParser.js';
import { parseWindowManagerDump, parseWindowInsetsState } from './windowManagerParser.js';
import { parseLogcatLines } from './logcatEventParser.js';
import { generateId } from './shared.js';

/**
 * Section markers used to split the dumpstate file.
 */
const SECTION_MARKERS = {
  surfaceFlinger: 'DUMP OF SERVICE SurfaceFlinger:',
  surfaceFlingerCritical: 'DUMP OF SERVICE CRITICAL SurfaceFlinger:',
  windowManager: 'DUMP OF SERVICE CRITICAL window:',
  windowManagerFull: 'DUMP OF SERVICE window:',
};

/**
 * Extract a section of text between a start marker and the next "DUMP OF SERVICE" or
 * "-------------------------------------------------------------------------------" divider.
 */
function extractSection(text, startMarker) {
  const startIdx = text.indexOf(startMarker);
  if (startIdx === -1) return null;

  // Start searching for the end after the full start marker line
  const lineEnd = text.indexOf('\n', startIdx + startMarker.length);
  const searchFrom = lineEnd !== -1 ? lineEnd + 1 : startIdx + startMarker.length;

  // Find the next section: look for "DUMP OF SERVICE" that starts a new section
  let endIdx = text.length;
  let pos = searchFrom;
  while (pos < text.length) {
    const nextDump = text.indexOf('\nDUMP OF SERVICE', pos);
    if (nextDump === -1) break;
    // Verify it's a new section header (not just text mentioning "DUMP OF SERVICE")
    endIdx = nextDump;
    break;
  }

  return text.slice(startIdx, endIdx);
}

/**
 * Extract all relevant sections from a dumpstate file.
 */
export function extractSections(text) {
  const sfSection = extractSection(text, SECTION_MARKERS.surfaceFlinger)
    || extractSection(text, SECTION_MARKERS.surfaceFlingerCritical);

  const wmSection = extractSection(text, SECTION_MARKERS.windowManager)
    || extractSection(text, SECTION_MARKERS.windowManagerFull);

  // Extract logcat sections - there may be multiple logcat sections in a dumpstate
  const logcatLines = [];
  const logcatSectionStarts = [
    'SYSTEM LOG',
    'MAIN LOG',
    '------ SYSTEM LOG',
    '------ MAIN LOG',
  ];

  for (const marker of logcatSectionStarts) {
    const idx = text.indexOf(marker);
    if (idx !== -1) {
      const sectionEnd = text.indexOf('------', idx + marker.length + 10);
      const section = text.slice(idx, sectionEnd !== -1 ? sectionEnd : Math.min(idx + 500000, text.length));
      const lines = section.split('\n');
      for (const line of lines) {
        // Filter for relevant tags
        if (/WindowManager:|SurfaceFlinger:|InsetsController:|VRI\[/.test(line)) {
          logcatLines.push(line);
        }
      }
    }
  }

  return {
    surfaceFlinger: sfSection,
    windowManager: wmSection,
    logcat: logcatLines,
  };
}

/**
 * Parse a full dumpstate file into a DisplaySnapshot.
 */
export function parseDumpstate(text) {
  const sections = extractSections(text);
  const warnings = [];
  const errors = [];

  // Parse SurfaceFlinger section
  let sfResult = null;
  if (sections.surfaceFlinger) {
    sfResult = parseSurfaceFlingerDump(sections.surfaceFlinger);
    warnings.push(...sfResult.warnings);
    errors.push(...sfResult.errors);
  } else {
    warnings.push('SurfaceFlinger dump section not found');
  }

  // Parse WindowManager section
  let wmResult = null;
  if (sections.windowManager) {
    wmResult = parseWindowManagerDump(sections.windowManager);
    warnings.push(...wmResult.warnings);
    errors.push(...wmResult.errors);
  } else {
    warnings.push('WindowManager dump section not found');
  }

  // Parse logcat events
  const timelineEvents = sections.logcat.length > 0
    ? parseLogcatLines(sections.logcat.join('\n'))
    : [];

  // Build display info
  const display = {
    displayId: sfResult?.displayInfo?.displayId ?? 0,
    resolution: sfResult?.displayInfo?.resolution ?? wmResult?.displayContents?.init ?? { width: 0, height: 0 },
    dpi: sfResult?.displayInfo?.dpi ?? { x: wmResult?.displayContents?.init?.dpi ?? 0, y: wmResult?.displayContents?.init?.dpi ?? 0 },
    rotation: 0,
    activeMode: sfResult?.displayInfo?.activeMode ?? null,
    cutout: wmResult?.insetsState?.displayCutout ?? null,
  };

  // Build snapshot
  const snapshot = {
    id: generateId(),
    timestamp: Date.now(),
    source: 'dumpstate',
    display,
    layers: sfResult?.hwcLayers ?? [],
    layerHierarchy: sfResult?.layerHierarchy ?? null,
    compositionList: sfResult?.compositionList ?? [],
    layerFEStates: sfResult?.layerFEStates ?? [],
    effects: sfResult?.effects ?? [],
    windows: wmResult?.animatorState?.windows ?? [],
    insetsState: wmResult?.insetsState ?? null,
    displayContents: wmResult?.displayContents ?? null,
  };

  return {
    snapshot,
    timeline: timelineEvents,
    warnings,
    errors,
  };
}

/**
 * Parse a single section (for the /parse-section endpoint).
 */
export function parseSection(text, sectionType) {
  switch (sectionType) {
    case 'surfaceflinger':
      return parseSurfaceFlingerDump(text);
    case 'windowmanager':
      return parseWindowManagerDump(text);
    case 'logcat':
      return { events: parseLogcatLines(text) };
    default:
      throw new Error(`Unknown section type: ${sectionType}`);
  }
}
