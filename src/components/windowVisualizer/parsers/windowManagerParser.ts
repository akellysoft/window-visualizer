import type { WindowState, ProvidedInset } from "@/types/windowManagerTypes";

const WINDOW_ENTRY_RE = /^\s+Window #(\d+) Window\{(\w+) u\d+ (.+?)\}:$/;
const FRAMES_RE = /Frames: parent=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\] display=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\] frame=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\] last=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/;
const VIEW_VISIBILITY_RE = /mViewVisibility=(0x[0-9a-f]+)/i;
const WINDOW_TYPE_RE = /ty=(\w+)/;
const HAS_SURFACE_RE = /mHasSurface=(true|false)/;
const IS_ON_SCREEN_RE = /isOnScreen=(true|false)/;
const IS_VISIBLE_RE = /isVisible=(true|false)/;
const OWNER_UID_RE = /mOwnerUid=(\d+)/;
const REQUESTED_SIZE_RE = /Requested w=(\d+) h=(\d+)/;
const BASE_LAYER_RE = /mBaseLayer=(\d+)/;
const SUB_LAYER_RE = /mSubLayer=(\d+)/;
const FORMAT_RE = /fmt=(\w+)/;
const DISPLAY_ID_RE = /mDisplayId=(\d+)/;
const PROVIDED_INSETS_RE = /InsetsFrameProvider: \{id=#(\w+), index=(\d+), type=(\w+), source=(\w+)/;

function parseVisibility(hexValue: string): "visible" | "gone" | "invisible" {
  const value = parseInt(hexValue, 16);
  if (value === 0) return "visible";
  if (value === 8) return "gone";
  return "invisible";
}

/**
 * Parse the "WINDOW MANAGER WINDOWS" section into individual window states.
 */
export function parseWindows(lines: string[]): WindowState[] {
  const windows: WindowState[] = [];
  let current: Partial<WindowState> | null = null;
  let currentBlock: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const entryMatch = WINDOW_ENTRY_RE.exec(line);

    if (entryMatch) {
      // Flush previous window
      if (current?.name) {
        const parsed = parseWindowBlock(current, currentBlock);
        windows.push(parsed);
      }
      const fullName = entryMatch[3];
      current = {
        index: Number(entryMatch[1]),
        windowHash: entryMatch[2],
        name: fullName,
        packageName: fullName.includes("/") ? fullName.split("/")[0] : fullName,
        displayId: 0,
        ownerUid: 0,
        windowType: "",
        windowTypeCode: 0,
        format: "",
        requestedSize: { width: 0, height: 0 },
        frames: {
          parent: { left: 0, top: 0, right: 0, bottom: 0 },
          display: { left: 0, top: 0, right: 0, bottom: 0 },
          frame: { left: 0, top: 0, right: 0, bottom: 0 },
          last: { left: 0, top: 0, right: 0, bottom: 0 },
          insetsChanged: false,
        },
        visibility: "visible",
        hasSurface: false,
        isOnScreen: false,
        isVisible: false,
        baseLayer: 0,
        subLayer: 0,
        animator: { name: fullName, shown: false, drawState: "" },
      };
      currentBlock = [];
      continue;
    }

    if (current) {
      currentBlock.push(line);
    }
  }

  // Flush last window
  if (current?.name) {
    const parsed = parseWindowBlock(current, currentBlock);
    windows.push(parsed);
  }

  return windows;
}

function parseWindowBlock(partial: Partial<WindowState>, blockLines: string[]): WindowState {
  const text = blockLines.join("\n");

  const framesMatch = FRAMES_RE.exec(text);
  if (framesMatch) {
    partial.frames = {
      parent: { left: Number(framesMatch[1]), top: Number(framesMatch[2]), right: Number(framesMatch[3]), bottom: Number(framesMatch[4]) },
      display: { left: Number(framesMatch[5]), top: Number(framesMatch[6]), right: Number(framesMatch[7]), bottom: Number(framesMatch[8]) },
      frame: { left: Number(framesMatch[9]), top: Number(framesMatch[10]), right: Number(framesMatch[11]), bottom: Number(framesMatch[12]) },
      last: { left: Number(framesMatch[13]), top: Number(framesMatch[14]), right: Number(framesMatch[15]), bottom: Number(framesMatch[16]) },
      insetsChanged: text.includes("insetsChanged=true"),
    };
  }

  const visibilityMatch = VIEW_VISIBILITY_RE.exec(text);
  if (visibilityMatch) {
    partial.visibility = parseVisibility(visibilityMatch[1]);
  }

  const typeMatch = WINDOW_TYPE_RE.exec(text);
  if (typeMatch) {
    partial.windowType = typeMatch[1];
    const codeMatch = /ty=(\d+)/.exec(text);
    partial.windowTypeCode = codeMatch ? Number(codeMatch[1]) : 0;
  }

  const hasSurfaceMatch = HAS_SURFACE_RE.exec(text);
  if (hasSurfaceMatch) partial.hasSurface = hasSurfaceMatch[1] === "true";

  const isOnScreenMatch = IS_ON_SCREEN_RE.exec(text);
  if (isOnScreenMatch) partial.isOnScreen = isOnScreenMatch[1] === "true";

  const isVisibleMatch = IS_VISIBLE_RE.exec(text);
  if (isVisibleMatch) partial.isVisible = isVisibleMatch[1] === "true";

  const uidMatch = OWNER_UID_RE.exec(text);
  if (uidMatch) partial.ownerUid = Number(uidMatch[1]);

  const sizeMatch = REQUESTED_SIZE_RE.exec(text);
  if (sizeMatch) partial.requestedSize = { width: Number(sizeMatch[1]), height: Number(sizeMatch[2]) };

  const baseLayerMatch = BASE_LAYER_RE.exec(text);
  if (baseLayerMatch) partial.baseLayer = Number(baseLayerMatch[1]);

  const subLayerMatch = SUB_LAYER_RE.exec(text);
  if (subLayerMatch) partial.subLayer = Number(subLayerMatch[1]);

  const formatMatch = FORMAT_RE.exec(text);
  if (formatMatch) partial.format = formatMatch[1];

  const displayIdMatch = DISPLAY_ID_RE.exec(text);
  if (displayIdMatch) partial.displayId = Number(displayIdMatch[1]);

  // Parse provided insets
  const insets: ProvidedInset[] = [];
  const insetRegex = new RegExp(PROVIDED_INSETS_RE.source, "g");
  let insetMatch: RegExpExecArray | null;
  while ((insetMatch = insetRegex.exec(text))) {
    insets.push({
      id: insetMatch[1],
      index: Number(insetMatch[2]),
      type: insetMatch[3],
      source: insetMatch[4],
    });
  }
  if (insets.length > 0) partial.providedInsets = insets;

  return partial as WindowState;
}

/**
 * Parse "WINDOW MANAGER DISPLAY CONTENTS" section to extract display info.
 */
export function parseDisplayContents(lines: string[]): { displayId: number; resolution: { width: number; height: number }; rotation: number; cutout?: import("@/types/insets").DisplayCutout } | null {
  const text = lines.join("\n");
  if (!text.trim()) return null;

  const displayIdMatch = /Display: mDisplayId=(\d+)/.exec(text);
  const initWidthMatch = /init=(\d+)x(\d+)/.exec(text);
  const rotationMatch = /mRotation=(\d+)/.exec(text);

  if (!initWidthMatch) return null;

  return {
    displayId: displayIdMatch ? Number(displayIdMatch[1]) : 0,
    resolution: {
      width: Number(initWidthMatch[1]),
      height: Number(initWidthMatch[2]),
    },
    rotation: rotationMatch ? Number(rotationMatch[1]) : 0,
  };
}
