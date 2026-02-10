import { extractSection } from "./shared";
import { parseCompositionList, parseDisplayInfo } from "./surfaceFlingerParser";
import { parseWindows, parseDisplayContents } from "./windowManagerParser";
import { parseRelayoutEvents } from "./logcatEventParser";
import type { DisplaySnapshot, DisplayInfo } from "@/types/windowVisualizerTypes";
import type { TimelineEvent } from "@/types/timelineTypes";
import { generateId } from "./shared";

export interface DumpstateSections {
  surfaceFlinger: {
    compositionList: string[];
    hwcLayers: string[];
    layerFEStates: string[];
    layerHierarchy: string[];
    displayInfo: string[];
  };
  windowManager: {
    windows: string[];
    displayContents: string[];
    animatorState: string[];
  };
  logcat: string[];
}

/**
 * Split a dumpstate file into named sections for targeted parsing.
 */
export function extractSections(text: string): DumpstateSections {
  const lines = text.split("\n");

  const compositionList = extractSection(
    lines,
    "Composition list",
    (line) => line.trim() === "" && lines[lines.indexOf(line) + 1]?.trim() === "",
    1,
  );

  const hwcLayers = extractSection(
    lines,
    /Display .+ \(active\) HWC layers:/,
    (line) => line.trim() === "" && !line.includes("|"),
  );

  const layerFEStates = extractSection(
    lines,
    "LayerFECompositionState list",
    (line) => line.startsWith("Offscreen") || line.startsWith("Display ") && line.includes("HWC layers"),
    1,
  );

  const layerHierarchy = extractSection(
    lines,
    "Layer Hierarchy",
    "Offscreen Hierarchy",
    1,
  );

  const displayInfo = extractSection(
    lines,
    "Pacesetter Display",
    (line) => line.trim() === "" && !line.includes("="),
  );

  const wmWindows = extractSection(
    lines,
    "WINDOW MANAGER WINDOWS (dumpsys window windows)",
    "WINDOW MANAGER",
    1,
  );

  const wmDisplayContents = extractSection(
    lines,
    "WINDOW MANAGER DISPLAY CONTENTS (dumpsys window displays)",
    "WINDOW MANAGER",
    1,
  );

  const wmAnimatorState = extractSection(
    lines,
    "WINDOW MANAGER ANIMATOR STATE (dumpsys window animator)",
    "WINDOW MANAGER",
    1,
  );

  // Extract logcat lines matching relayout patterns
  const relayoutPattern = /WindowManager: Relayout|VRI\[.*\].*Relayout returned/;
  const logcat = lines.filter((line) => relayoutPattern.test(line));

  return {
    surfaceFlinger: {
      compositionList,
      hwcLayers,
      layerFEStates,
      layerHierarchy,
      displayInfo,
    },
    windowManager: {
      windows: wmWindows,
      displayContents: wmDisplayContents,
      animatorState: wmAnimatorState,
    },
    logcat,
  };
}

/**
 * Parse a complete dumpstate file into a DisplaySnapshot and timeline events.
 */
export function parseDumpstate(text: string): { snapshot: DisplaySnapshot; events: TimelineEvent[] } {
  const sections = extractSections(text);

  // Parse display info from WM display contents (more reliable for display dimensions)
  const displayContents = parseDisplayContents(sections.windowManager.displayContents);
  const sfDisplayInfo = parseDisplayInfo(sections.surfaceFlinger.displayInfo);

  const display: DisplayInfo = {
    displayId: displayContents?.displayId ?? 0,
    resolution: displayContents?.resolution ?? sfDisplayInfo?.resolution ?? { width: 1080, height: 2340 },
    dpi: sfDisplayInfo?.dpi ?? { x: 450, y: 450 },
    rotation: displayContents?.rotation ?? 0,
    activeMode: sfDisplayInfo?.activeMode,
    cutout: displayContents?.cutout,
  };

  // Parse layers (parseCompositionList, parseHwcLayers, parseLayerHierarchy accept string;
  // parseLayerFEStates accepts string[])
  const layers = parseCompositionList(sections.surfaceFlinger.compositionList.join("\n"));
  // TODO: enrich snapshot with hwcLayers, layerFEStates, hierarchy once
  // DisplaySnapshot schema supports them.

  // Parse windows
  const windows = parseWindows(sections.windowManager.windows);

  // Parse logcat events
  const events = parseRelayoutEvents(sections.logcat);

  const snapshot: DisplaySnapshot = {
    id: generateId(),
    timestamp: Date.now(),
    source: "dumpstate",
    display,
    layers,
    windows,
  };

  return { snapshot, events };
}
