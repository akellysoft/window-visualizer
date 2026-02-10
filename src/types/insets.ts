export type Rect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export type Point = {
  x: number;
  y: number;
};

export type InsetsValues = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export type RoundedCorner = {
  position: string;
  radius: number;
  center: Point;
};

export type DisplayCutout = {
  insets?: Rect;
  waterfall?: InsetsValues;
  boundingRects: Rect[];
  cutoutSpec?: string;
  displayWidth?: number;
  displayHeight?: number;
  physicalDisplayWidth?: number;
  physicalDisplayHeight?: number;
  density?: number;
  rotation?: number;
  scale?: number;
  physicalPixelDisplaySizeRatio?: number;
};

export type DisplayShape = {
  spec?: string;
  displayWidth?: number;
  displayHeight?: number;
  rotation?: number;
  offsetX?: number;
  offsetY?: number;
  scale?: number;
  physicalPixelDisplaySizeRatio?: number;
};

export type InsetsSource = {
  id: string;
  type: string;
  frame: Rect;
  visible?: boolean;
  sideHint?: string;
  flags?: string;
};

export type InsetsState = {
  host?: string;
  displayFrame?: Rect;
  displayCutout?: DisplayCutout;
  roundedCorners: RoundedCorner[];
  roundedCornerFrame?: Rect;
  sources: InsetsSource[];
  privacyIndicatorBounds?: Rect;
  displayShape?: DisplayShape;
};

export type InsetsParseResult = {
  state: InsetsState;
  warnings: string[];
  errors: string[];
};
