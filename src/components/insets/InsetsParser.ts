import type { DisplayCutout, InsetsParseResult, InsetsSource, InsetsState, InsetsValues, Rect, RoundedCorner } from "@/types/insets";

const rectRegex = /Rect\(\s*(-?\d+)\s*,\s*(-?\d+)\s*-\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/g;
const frameRegex = /\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]\s*\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]/;

const parseRectFromMatch = (match: RegExpExecArray): Rect => ({
  left: Number(match[1]),
  top: Number(match[2]),
  right: Number(match[3]),
  bottom: Number(match[4]),
});

const parseRectFromString = (text: string): Rect | null => {
  const match = /Rect\(\s*(-?\d+)\s*,\s*(-?\d+)\s*-\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/.exec(text);
  return match ? parseRectFromMatch(match) : null;
};

const parseFrameFromString = (text: string): Rect | null => {
  const match = frameRegex.exec(text);
  if (!match) return null;
  return {
    left: Number(match[1]),
    top: Number(match[2]),
    right: Number(match[3]),
    bottom: Number(match[4]),
  };
};

const parseRoundedCorners = (text: string): RoundedCorner[] => {
  const corners: RoundedCorner[] = [];
  const cornerRegex = /RoundedCorner\{position=([^,]+),\s*radius=(\d+),\s*center=Point\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)\}/g;
  let match: RegExpExecArray | null;
  while ((match = cornerRegex.exec(text))) {
    corners.push({
      position: match[1],
      radius: Number(match[2]),
      center: { x: Number(match[3]), y: Number(match[4]) },
    });
  }
  return corners;
};

const parseInsetsValues = (block: string): InsetsValues | undefined => {
  const leftMatch = /left=(-?\d+)/.exec(block);
  const topMatch = /top=(-?\d+)/.exec(block);
  const rightMatch = /right=(-?\d+)/.exec(block);
  const bottomMatch = /bottom=(-?\d+)/.exec(block);
  if (!leftMatch || !topMatch || !rightMatch || !bottomMatch) return undefined;
  return {
    left: Number(leftMatch[1]),
    top: Number(topMatch[1]),
    right: Number(rightMatch[1]),
    bottom: Number(bottomMatch[1]),
  };
};

const extractBraceBlock = (text: string, startToken: string): string | null => {
  const startIndex = text.indexOf(startToken);
  if (startIndex === -1) return null;
  const contentStart = startIndex + startToken.length;
  let depth = 1;
  for (let i = contentStart; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "{") depth += 1;
    if (ch === "}") depth -= 1;
    if (depth === 0) {
      return text.slice(contentStart, i);
    }
  }
  return null;
};

const parseDisplayCutout = (text: string): DisplayCutout | undefined => {
  const insetsMatch = /insets=Rect\(\s*(-?\d+)\s*,\s*(-?\d+)\s*-\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/.exec(text);
  const insets = insetsMatch ? parseRectFromMatch(insetsMatch) : undefined;
  const waterfallMatch = /waterfall=Insets\{([^}]+)\}/.exec(text);
  const waterfall = waterfallMatch ? parseInsetsValues(waterfallMatch[1]) : undefined;

  const boundingRects: Rect[] = [];
  const boundingMatch = /boundingRect=\{Bounds=\[(.*?)\]\}/s.exec(text);
  if (boundingMatch) {
    const boundsText = boundingMatch[1];
    let rectMatch: RegExpExecArray | null;
    const regex = new RegExp(rectRegex);
    while ((rectMatch = regex.exec(boundsText))) {
      boundingRects.push(parseRectFromMatch(rectMatch));
    }
  }

  const cutoutInfo = extractBraceBlock(text, "cutoutPathParserInfo={CutoutPathParserInfo{") ?? "";
  const cutoutSpecMatch = /cutoutSpec=\{([^}]+)\}/.exec(cutoutInfo);
  const displayWidthMatch = /displayWidth=(\d+)/.exec(cutoutInfo);
  const displayHeightMatch = /displayHeight=(\d+)/.exec(cutoutInfo);
  const physicalDisplayWidthMatch = /physicalDisplayWidth=(\d+)/.exec(cutoutInfo);
  const physicalDisplayHeightMatch = /physicalDisplayHeight=(\d+)/.exec(cutoutInfo);
  const densityMatch = /density=\{([0-9.]+)\}/.exec(cutoutInfo);
  const rotationMatch = /rotation=\{(-?\d+)\}/.exec(cutoutInfo);
  const scaleMatch = /scale=\{([0-9.]+)\}/.exec(cutoutInfo);
  const ratioMatch = /physicalPixelDisplaySizeRatio=\{([0-9.]+)\}/.exec(cutoutInfo);

  if (!insets && !waterfall && boundingRects.length === 0 && !cutoutInfo) return undefined;
  return {
    insets,
    waterfall,
    boundingRects,
    cutoutSpec: cutoutSpecMatch?.[1],
    displayWidth: displayWidthMatch ? Number(displayWidthMatch[1]) : undefined,
    displayHeight: displayHeightMatch ? Number(displayHeightMatch[1]) : undefined,
    physicalDisplayWidth: physicalDisplayWidthMatch ? Number(physicalDisplayWidthMatch[1]) : undefined,
    physicalDisplayHeight: physicalDisplayHeightMatch ? Number(physicalDisplayHeightMatch[1]) : undefined,
    density: densityMatch ? Number(densityMatch[1]) : undefined,
    rotation: rotationMatch ? Number(rotationMatch[1]) : undefined,
    scale: scaleMatch ? Number(scaleMatch[1]) : undefined,
    physicalPixelDisplaySizeRatio: ratioMatch ? Number(ratioMatch[1]) : undefined,
  };
};

const parseSources = (text: string): InsetsSource[] => {
  const sources: InsetsSource[] = [];
  const sourceRegex = /InsetsSource:\s*\{([^}]+)\}/g;
  let match: RegExpExecArray | null;
  while ((match = sourceRegex.exec(text))) {
    const block = match[1].trim();
    const idMatch = /^(\S+)/.exec(block);
    const typeMatch = /mType=([^\s]+)/.exec(block);
    const frameMatch = /mFrame=([^\s]+)/.exec(block);
    const visibleMatch = /mVisible=(true|false)/.exec(block);
    const sideHintMatch = /mSideHint=([^\s]+)/.exec(block);
    const flagsMatch = /mFlags=([^\s]*)/.exec(block);
    const frame = frameMatch ? parseFrameFromString(frameMatch[1]) : null;
    if (!idMatch || !typeMatch || !frame) continue;
    sources.push({
      id: idMatch[1],
      type: typeMatch[1],
      frame,
      visible: visibleMatch ? visibleMatch[1] === "true" : undefined,
      sideHint: sideHintMatch ? sideHintMatch[1] : undefined,
      flags: flagsMatch ? flagsMatch[1] : undefined,
    });
  }
  return sources;
};

export const parseInsetsLog = (text: string): InsetsParseResult => {
  const warnings: string[] = [];
  const errors: string[] = [];

  const hostMatch = /host=([^,\s]+)/.exec(text);
  const host = hostMatch ? hostMatch[1] : undefined;

  const displayFrameMatch = /mDisplayFrame=Rect\(\s*(-?\d+)\s*,\s*(-?\d+)\s*-\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/.exec(text);
  const displayFrame = displayFrameMatch ? parseRectFromMatch(displayFrameMatch) : undefined;
  if (!displayFrame) errors.push("DisplayFrame을 찾지 못했습니다.");

  const displayCutout = parseDisplayCutout(text);
  if (!displayCutout) warnings.push("DisplayCutout 정보를 찾지 못했습니다.");

  const roundedCorners = parseRoundedCorners(text);
  if (roundedCorners.length === 0) warnings.push("RoundedCorners 정보를 찾지 못했습니다.");

  const roundedCornerFrameMatch = /mRoundedCornerFrame=Rect\(\s*(-?\d+)\s*,\s*(-?\d+)\s*-\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/.exec(text);
  const roundedCornerFrame = roundedCornerFrameMatch ? parseRectFromMatch(roundedCornerFrameMatch) : undefined;

  const sources = parseSources(text);
  if (sources.length === 0) warnings.push("InsetsSource 목록을 찾지 못했습니다.");

  const privacyMatch = /mPrivacyIndicatorBounds=\w*\s*\{[^}]*?bounds=Rect\(([^)]+)\)/s.exec(text);
  const privacyIndicatorBounds = privacyMatch ? parseRectFromString(`Rect(${privacyMatch[1]})`) ?? undefined : undefined;

  const displayShapeMatch = /mDisplayShape=DisplayShape\{([^}]+)\}/.exec(text);
  const displayShapeBlock = displayShapeMatch ? displayShapeMatch[1] : "";
  const displayShape = displayShapeBlock
    ? {
        spec: /spec=([^ ]+)/.exec(displayShapeBlock)?.[1],
        displayWidth: /displayWidth=(\d+)/.exec(displayShapeBlock)?.[1]
          ? Number(/displayWidth=(\d+)/.exec(displayShapeBlock)![1])
          : undefined,
        displayHeight: /displayHeight=(\d+)/.exec(displayShapeBlock)?.[1]
          ? Number(/displayHeight=(\d+)/.exec(displayShapeBlock)![1])
          : undefined,
        rotation: /rotation=(-?\d+)/.exec(displayShapeBlock)?.[1]
          ? Number(/rotation=(-?\d+)/.exec(displayShapeBlock)![1])
          : undefined,
        offsetX: /offsetX=(-?\d+)/.exec(displayShapeBlock)?.[1]
          ? Number(/offsetX=(-?\d+)/.exec(displayShapeBlock)![1])
          : undefined,
        offsetY: /offsetY=(-?\d+)/.exec(displayShapeBlock)?.[1]
          ? Number(/offsetY=(-?\d+)/.exec(displayShapeBlock)![1])
          : undefined,
        scale: /scale=([0-9.]+)/.exec(displayShapeBlock)?.[1]
          ? Number(/scale=([0-9.]+)/.exec(displayShapeBlock)![1])
          : undefined,
        physicalPixelDisplaySizeRatio: /physicalPixelDisplaySizeRatio=([0-9.]+)/.exec(displayShapeBlock)?.[1]
          ? Number(/physicalPixelDisplaySizeRatio=([0-9.]+)/.exec(displayShapeBlock)![1])
          : undefined,
      }
    : undefined;

  const state: InsetsState = {
    host,
    displayFrame,
    displayCutout,
    roundedCorners,
    roundedCornerFrame,
    sources,
    privacyIndicatorBounds,
    displayShape,
  };

  return { state, warnings, errors };
};
