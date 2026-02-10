/**
 * WindowManager dump parser.
 * Parses Window Manager state including InsetsState, window frames,
 * display info, and policy state from `dumpsys window` output.
 */

import { parseRect, parseFrame, parseInsets } from './shared.js';

// --- Regex patterns from architecture plan ---
const WINDOW_ENTRY_RE = /^\s+Window #(\d+) Window\{(\w+) u\d+ (.+?)\}:/;
const FRAMES_RE = /Frames: parent=(\[[^\]]+\]\[[^\]]+\]) display=(\[[^\]]+\]\[[^\]]+\]) frame=(\[[^\]]+\]\[[^\]]+\])/;
const VIEW_VISIBILITY_RE = /mViewVisibility=(0x[0-9a-f]+)/;
const WINDOW_TYPE_RE = /ty=(\w+)/;
const HAS_SURFACE_RE = /mHasSurface=(true|false)/;
const IS_ON_SCREEN_RE = /isOnScreen=(true|false)/;
const IS_VISIBLE_RE = /isVisible=(true|false)/;

/**
 * Parse InsetsSource entries from both dumpsys and logcat formats.
 */
export function parseInsetsSources(text) {
  const sources = [];
  const seen = new Set();

  // Format 1: dumpsys window (InsetsState section)
  const regex1 = /InsetsSource\s+id=([^\s]+)\s+type=([^\s]+)\s+frame=(\[[^\]]+\]\[[^\]]+\])\s+visible=(true|false)\s+flags=([^\s]*)\s+sideHint=([^\s]+)/g;
  let match;
  while ((match = regex1.exec(text)) !== null) {
    const frame = parseFrame(match[3]);
    if (frame && !seen.has(match[1])) {
      seen.add(match[1]);
      sources.push({
        id: match[1],
        type: match[2],
        frame,
        visible: match[4] === 'true',
        flags: match[5] || undefined,
        sideHint: match[6],
      });
    }
  }

  // Format 2: logcat InsetsController (InsetsSource: {...})
  const regex2 = /InsetsSource:\s*\{([^}]+)\}/g;
  while ((match = regex2.exec(text)) !== null) {
    const block = match[1].trim();
    const idMatch = /^(\S+)/.exec(block);
    const typeMatch = /mType=([^\s]+)/.exec(block);
    const frameMatch = /mFrame=(\[[^\]]+\]\[[^\]]+\])/.exec(block);
    const visibleMatch = /mVisible=(true|false)/.exec(block);
    const sideHintMatch = /mSideHint=([^\s]+)/.exec(block);
    const flagsMatch = /mFlags=([^\s]*)/.exec(block);

    const frame = frameMatch ? parseFrame(frameMatch[1]) : null;
    if (idMatch && typeMatch && frame && !seen.has(idMatch[1])) {
      seen.add(idMatch[1]);
      sources.push({
        id: idMatch[1],
        type: typeMatch[1],
        frame,
        visible: visibleMatch ? visibleMatch[1] === 'true' : undefined,
        sideHint: sideHintMatch ? sideHintMatch[1] : undefined,
        flags: flagsMatch ? flagsMatch[1] : undefined,
      });
    }
  }

  return sources;
}

/**
 * Parse DisplayCutout from dump text.
 */
export function parseDisplayCutout(text) {
  const cutoutMatch = text.match(/DisplayCutout\{([^}]*(?:\{[^}]*\}[^}]*)*)\}/);
  if (!cutoutMatch) return null;

  const block = cutoutMatch[0];

  const insetsMatch = block.match(/insets=Rect\(\s*(-?\d+)\s*,\s*(-?\d+)\s*-\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/);
  const insets = insetsMatch ? {
    left: parseInt(insetsMatch[1], 10),
    top: parseInt(insetsMatch[2], 10),
    right: parseInt(insetsMatch[3], 10),
    bottom: parseInt(insetsMatch[4], 10),
  } : undefined;

  const waterfallMatch = block.match(/waterfall=Insets\{([^}]+)\}/);
  const waterfall = waterfallMatch ? parseInsets(`Insets{${waterfallMatch[1]}}`) : undefined;

  const boundingRects = [];
  const boundsMatch = block.match(/Bounds=\[(.*?)\]/s);
  if (boundsMatch) {
    const rectRegex = /Rect\(\s*(-?\d+)\s*,\s*(-?\d+)\s*-\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/g;
    let rm;
    while ((rm = rectRegex.exec(boundsMatch[1])) !== null) {
      boundingRects.push({
        left: parseInt(rm[1], 10), top: parseInt(rm[2], 10),
        right: parseInt(rm[3], 10), bottom: parseInt(rm[4], 10),
      });
    }
  }

  const dwMatch = block.match(/displayWidth=(\d+)/);
  const dhMatch = block.match(/displayHeight=(\d+)/);
  const pdwMatch = block.match(/physicalDisplayWidth=(\d+)/);
  const pdhMatch = block.match(/physicalDisplayHeight=(\d+)/);
  const densityMatch = block.match(/density=\{([0-9.]+)\}/);
  const rotationMatch = block.match(/rotation=\{(-?\d+)\}/);
  const scaleMatch = block.match(/scale=\{([0-9.]+)\}/);
  const ratioMatch = block.match(/physicalPixelDisplaySizeRatio=\{([0-9.]+)\}/);
  const cutoutSpecMatch = block.match(/cutoutSpec=\{([^}]+)\}/);

  return {
    insets,
    waterfall,
    boundingRects,
    displayWidth: dwMatch ? parseInt(dwMatch[1], 10) : undefined,
    displayHeight: dhMatch ? parseInt(dhMatch[1], 10) : undefined,
    physicalDisplayWidth: pdwMatch ? parseInt(pdwMatch[1], 10) : undefined,
    physicalDisplayHeight: pdhMatch ? parseInt(pdhMatch[1], 10) : undefined,
    density: densityMatch ? parseFloat(densityMatch[1]) : undefined,
    rotation: rotationMatch ? parseInt(rotationMatch[1], 10) : undefined,
    scale: scaleMatch ? parseFloat(scaleMatch[1]) : undefined,
    physicalPixelDisplaySizeRatio: ratioMatch ? parseFloat(ratioMatch[1]) : undefined,
    cutoutSpec: cutoutSpecMatch ? cutoutSpecMatch[1] : undefined,
  };
}

/**
 * Parse RoundedCorners.
 */
export function parseRoundedCorners(text) {
  const corners = [];
  const regex = /RoundedCorner\{position=([^,]+),\s*radius=(\d+),\s*center=Point\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)\}/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    corners.push({
      position: match[1],
      radius: parseInt(match[2], 10),
      center: { x: parseInt(match[3], 10), y: parseInt(match[4], 10) },
    });
  }
  return corners;
}

/**
 * Parse WindowInsetsStateController section.
 */
export function parseWindowInsetsState(text) {
  const stateStart = text.indexOf('WindowInsetsStateController');
  if (stateStart === -1) return null;

  const chunk = text.slice(stateStart, stateStart + 10000);

  const displayFrameMatch = chunk.match(/mDisplayFrame=Rect\(\s*(-?\d+)\s*,\s*(-?\d+)\s*-\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/);
  const displayFrame = displayFrameMatch ? {
    left: parseInt(displayFrameMatch[1], 10), top: parseInt(displayFrameMatch[2], 10),
    right: parseInt(displayFrameMatch[3], 10), bottom: parseInt(displayFrameMatch[4], 10),
  } : undefined;

  const displayCutout = parseDisplayCutout(chunk);
  const roundedCorners = parseRoundedCorners(chunk);
  const sources = parseInsetsSources(chunk);

  const rcfMatch = chunk.match(/mRoundedCornerFrame=Rect\(\s*(-?\d+)\s*,\s*(-?\d+)\s*-\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/);
  const roundedCornerFrame = rcfMatch ? {
    left: parseInt(rcfMatch[1], 10), top: parseInt(rcfMatch[2], 10),
    right: parseInt(rcfMatch[3], 10), bottom: parseInt(rcfMatch[4], 10),
  } : undefined;

  const privacyMatch = chunk.match(/mPrivacyIndicatorBounds=\w*\s*\{[^}]*?bounds=Rect\(([^)]+)\)/s);
  const privacyIndicatorBounds = privacyMatch ? parseRect(`Rect(${privacyMatch[1]})`) : undefined;

  const shapeMatch = chunk.match(/mDisplayShape=DisplayShape\{([^}]+)\}/);
  let displayShape;
  if (shapeMatch) {
    const sb = shapeMatch[1];
    displayShape = {
      spec: /spec=([^\s]+)/.exec(sb)?.[1],
      displayWidth: /displayWidth=(\d+)/.exec(sb)?.[1] ? parseInt(/displayWidth=(\d+)/.exec(sb)[1], 10) : undefined,
      displayHeight: /displayHeight=(\d+)/.exec(sb)?.[1] ? parseInt(/displayHeight=(\d+)/.exec(sb)[1], 10) : undefined,
      rotation: /rotation=(-?\d+)/.exec(sb)?.[1] ? parseInt(/rotation=(-?\d+)/.exec(sb)[1], 10) : undefined,
    };
  }

  const statusPolicyMatch = chunk.match(/InsetsPolicy[\s\S]*?status:\s+(\w+)/);
  const navPolicyMatch = chunk.match(/nav:\s+(\w+)/);

  return {
    displayFrame,
    displayCutout,
    roundedCorners,
    roundedCornerFrame,
    sources,
    privacyIndicatorBounds,
    displayShape,
    insetsPolicy: {
      status: statusPolicyMatch?.[1],
      nav: navPolicyMatch?.[1],
    },
  };
}

/**
 * Parse the full window list from WINDOW MANAGER WINDOWS section.
 * Extracts each Window#{N} entry with frames, visibility, type, etc.
 */
export function parseWindowList(text) {
  const windows = [];
  const lines = text.split('\n');
  let current = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Match window entry header: "  Window #0 Window{abc123 u0 StatusBar}:"
    const entryMatch = WINDOW_ENTRY_RE.exec(line);
    if (entryMatch) {
      if (current) windows.push(current);
      current = {
        index: parseInt(entryMatch[1], 10),
        windowHash: entryMatch[2],
        name: entryMatch[3].trim(),
        displayId: 0,
        ownerUid: 0,
        packageName: '',
        windowType: '',
        windowTypeCode: 0,
        format: '',
        requestedSize: { width: 0, height: 0 },
        frames: {
          parent: { left: 0, top: 0, right: 0, bottom: 0 },
          display: { left: 0, top: 0, right: 0, bottom: 0 },
          frame: { left: 0, top: 0, right: 0, bottom: 0 },
          last: { left: 0, top: 0, right: 0, bottom: 0 },
          insetsChanged: false,
        },
        visibility: 'gone',
        hasSurface: false,
        isOnScreen: false,
        isVisible: false,
        baseLayer: 0,
        subLayer: 0,
        animator: { name: entryMatch[3].trim(), shown: false, drawState: '' },
      };
      continue;
    }

    if (!current) continue;
    const trimmed = line.trim();

    // Frames
    const framesMatch = FRAMES_RE.exec(trimmed);
    if (framesMatch) {
      current.frames.parent = parseFrame(framesMatch[1]) ?? current.frames.parent;
      current.frames.display = parseFrame(framesMatch[2]) ?? current.frames.display;
      current.frames.frame = parseFrame(framesMatch[3]) ?? current.frames.frame;
      continue;
    }

    // Window type
    const typeMatch = WINDOW_TYPE_RE.exec(trimmed);
    if (typeMatch) {
      current.windowType = typeMatch[1];
    }

    // View visibility
    const visMatch = VIEW_VISIBILITY_RE.exec(trimmed);
    if (visMatch) {
      current.visibility = visMatch[1] === '0x0' ? 'visible' : 'gone';
    }

    // hasSurface
    const surfaceMatch = HAS_SURFACE_RE.exec(trimmed);
    if (surfaceMatch) {
      current.hasSurface = surfaceMatch[1] === 'true';
    }

    // isOnScreen
    const onScreenMatch = IS_ON_SCREEN_RE.exec(trimmed);
    if (onScreenMatch) {
      current.isOnScreen = onScreenMatch[1] === 'true';
    }

    // isVisible
    const visibleMatch = IS_VISIBLE_RE.exec(trimmed);
    if (visibleMatch) {
      current.isVisible = visibleMatch[1] === 'true';
    }

    // Package name from mOwnerUid line (e.g., "mOwnerUid=10123 showForAllUsers=false ...")
    const pkgMatch = trimmed.match(/package=(\S+)/);
    if (pkgMatch) {
      current.packageName = pkgMatch[1];
    }

    // Requested size
    const reqMatch = trimmed.match(/mRequestedWidth=(\d+)\s+mRequestedHeight=(\d+)/);
    if (reqMatch) {
      current.requestedSize = { width: parseInt(reqMatch[1], 10), height: parseInt(reqMatch[2], 10) };
    }

    // Display ID
    const dispMatch = trimmed.match(/mDisplayId=(\d+)/);
    if (dispMatch) {
      current.displayId = parseInt(dispMatch[1], 10);
    }
  }

  if (current) windows.push(current);
  return windows;
}

/**
 * Parse Window Animator state.
 */
export function parseAnimatorState(text) {
  const animStart = text.indexOf('WINDOW MANAGER ANIMATOR STATE');
  if (animStart === -1) return null;

  const chunk = text.slice(animStart, animStart + 3000);

  const displayMatch = chunk.match(/Display\{#(\d+)\s+state=(\w+)\s+size=(\d+)x(\d+)\s+(\w+)\}/);
  const display = displayMatch ? {
    id: parseInt(displayMatch[1], 10),
    state: displayMatch[2],
    width: parseInt(displayMatch[3], 10),
    height: parseInt(displayMatch[4], 10),
    rotation: displayMatch[5],
  } : undefined;

  const windows = [];
  const winRegex = /Window\s+#(\d+):\s+WindowStateAnimator\{[^}]*\s+([^}]+)\}/g;
  let match;
  while ((match = winRegex.exec(chunk)) !== null) {
    windows.push({
      index: parseInt(match[1], 10),
      name: match[2].trim(),
    });
  }

  return { display, windows };
}

/**
 * Parse display contents section.
 */
export function parseDisplayContents(text) {
  const displayStart = text.indexOf('WINDOW MANAGER DISPLAY CONTENTS');
  if (displayStart === -1) return null;

  const chunk = text.slice(displayStart, displayStart + 5000);

  const dimMatch = chunk.match(/init=(\d+)x(\d+)\s+(\d+)dpi/);
  const init = dimMatch ? {
    width: parseInt(dimMatch[1], 10),
    height: parseInt(dimMatch[2], 10),
    dpi: parseInt(dimMatch[3], 10),
  } : undefined;

  const curMatch = chunk.match(/cur=(\d+)x(\d+)/);
  const current = curMatch ? {
    width: parseInt(curMatch[1], 10),
    height: parseInt(curMatch[2], 10),
  } : undefined;

  const initCutout = parseDisplayCutout(chunk.slice(0, chunk.indexOf('baseCutout=') > -1 ? chunk.indexOf('baseCutout=') : chunk.length));
  const baseCutoutStart = chunk.indexOf('baseCutout=');
  const baseCutout = baseCutoutStart > -1 ? parseDisplayCutout(chunk.slice(baseCutoutStart)) : null;

  const initRCStart = chunk.indexOf('initRoundedCorners=');
  const baseRCStart = chunk.indexOf('baseRoundedCorners=');
  const initRoundedCorners = initRCStart > -1
    ? parseRoundedCorners(chunk.slice(initRCStart, baseRCStart > -1 ? baseRCStart : chunk.length))
    : [];

  const focusMatch = chunk.match(/mCurrentFocus=Window\{[^\s]+\s+u\d+\s+([^}]+)\}/);
  const currentFocus = focusMatch ? focusMatch[1].trim() : undefined;

  const focusedAppMatch = chunk.match(/mFocusedApp=ActivityRecord\{[^\s]+\s+u\d+\s+([^}]+)\}/);
  const focusedApp = focusedAppMatch ? focusedAppMatch[1].trim() : undefined;

  return {
    init,
    current,
    initCutout,
    baseCutout,
    initRoundedCorners,
    currentFocus,
    focusedApp,
  };
}

/**
 * Full WindowManager dump parser.
 */
export function parseWindowManagerDump(text) {
  const warnings = [];

  const insetsState = parseWindowInsetsState(text);
  if (!insetsState) warnings.push('WindowInsetsStateController section not found');

  const animatorState = parseAnimatorState(text);
  const displayContents = parseDisplayContents(text);
  if (!displayContents) warnings.push('Display contents section not found');

  const windowList = parseWindowList(text);
  if (windowList.length === 0) warnings.push('No windows found in dump');

  return {
    insetsState,
    animatorState,
    displayContents,
    windowList,
    warnings,
    errors: [],
    timestamp: new Date().toISOString(),
  };
}
