import type { SurfaceFlingerLayer, HwcLayer, LayerHierarchyNode, LayerFEState } from "@/types/surfaceFlingerTypes";
import type { DisplayInfo, DisplayMode } from "@/types/windowVisualizerTypes";

/**
 * Parse the "Composition list (bottom to top)" section from SurfaceFlinger dump.
 * Each layer entry has a header line "  Layer [N] name#N" followed by indented properties.
 */
export function parseCompositionList(text: string): SurfaceFlingerLayer[] {
  const layers: SurfaceFlingerLayer[] = [];
  const lines = text.split("\n");
  let current: Partial<SurfaceFlingerLayer> | null = null;

  const LAYER_RE = /^\s*Layer\s+\[(\d+)\]\s+(.+)$/;
  const VISIBLE_RE = /^\s+visible reason=(.*)$/;
  const INVISIBLE_RE = /^\s+invisible reason=(.*)$/;
  const BOUNDS_RE = /bounds=\{(-?\d+),(-?\d+),(-?\d+),(-?\d+)\}/;
  const TRANSFORM_RE = /toDisplayTransform=\{([^}]+)\}/;
  const METADATA_RE = /metadata\{([^}]+)\}/;
  const FRAME_RATE_RE = /frameRate:\s*([\d.]+)\s*Hz,\s*category:\s*(\w+),\s*selectionStrategy:\s*(\w+)/;
  const INPUT_RE = /input\{([^}]+)\s+touchableRegion=\{(-?\d+),(-?\d+),(-?\d+),(-?\d+)\}\}/;

  for (const line of lines) {
    const layerMatch = LAYER_RE.exec(line);
    if (layerMatch) {
      if (current?.name) {
        layers.push(current as SurfaceFlingerLayer);
      }
      current = {
        layerIndex: Number(layerMatch[1]),
        name: layerMatch[2].trim(),
        visibleReason: "",
        bounds: { left: 0, top: 0, right: 0, bottom: 0 },
      };
      continue;
    }

    if (!current) continue;

    const visibleMatch = VISIBLE_RE.exec(line);
    if (visibleMatch) {
      current.visibleReason = visibleMatch[1].trim();
      current.invisible = false;
      continue;
    }

    const invisibleMatch = INVISIBLE_RE.exec(line);
    if (invisibleMatch) {
      current.invisibleReason = invisibleMatch[1].trim();
      current.invisible = true;
      continue;
    }

    const boundsMatch = BOUNDS_RE.exec(line);
    if (boundsMatch) {
      current.bounds = {
        left: Number(boundsMatch[1]),
        top: Number(boundsMatch[2]),
        right: Number(boundsMatch[3]),
        bottom: Number(boundsMatch[4]),
      };
    }

    const transformMatch = TRANSFORM_RE.exec(line);
    if (transformMatch) {
      current.transform = transformMatch[1].trim();
    }

    const metadataMatch = METADATA_RE.exec(line);
    if (metadataMatch) {
      const pairs: Record<string, string> = {};
      for (const item of metadataMatch[1].split(",")) {
        const [key, value] = item.split(":").map(s => s.trim());
        if (key && value !== undefined) {
          pairs[key] = value;
        }
      }
      current.metadata = pairs;
    }

    const frameRateMatch = FRAME_RATE_RE.exec(line);
    if (frameRateMatch) {
      current.frameRate = {
        hz: Number(frameRateMatch[1]),
        category: frameRateMatch[2],
        strategy: frameRateMatch[3],
      };
    }

    const inputMatch = INPUT_RE.exec(line);
    if (inputMatch) {
      current.input = {
        flags: inputMatch[1].trim(),
        touchableRegion: {
          left: Number(inputMatch[2]),
          top: Number(inputMatch[3]),
          right: Number(inputMatch[4]),
          bottom: Number(inputMatch[5]),
        },
      };
    }
  }

  if (current?.name) {
    layers.push(current as SurfaceFlingerLayer);
  }

  return layers;
}

/**
 * Parse the "HWC layers" table from SurfaceFlinger dump.
 * The table has alternating name rows and data rows with | separators.
 */
export function parseHwcLayers(text: string): HwcLayer[] {
  const layers: HwcLayer[] = [];
  const lines = text.split("\n");
  let pendingName: string | null = null;

  const SEPARATOR_RE = /^-{10,}$/;
  const DATA_RE = /^\s+(\d+)\s+\|\s+(\d+)\s+\|\s+(\d+)\s+\|\s+(\w+)\s+\|\s+(\d+)\s+\|\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+\|\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)/;

  for (const line of lines) {
    if (SEPARATOR_RE.test(line.trim())) {
      continue;
    }

    // Skip header rows
    if (line.includes("Layer name") || line.includes("Z |")) {
      continue;
    }

    const dataMatch = DATA_RE.exec(line);
    if (dataMatch && pendingName) {
      const focused = line.includes("[*]");
      layers.push({
        name: pendingName,
        zOrder: Number(dataMatch[1]),
        windowType: Number(dataMatch[2]),
        layerClass: Number(dataMatch[3]),
        compositionType: dataMatch[4] as HwcLayer["compositionType"],
        transform: Number(dataMatch[5]),
        displayFrame: {
          left: Number(dataMatch[6]),
          top: Number(dataMatch[7]),
          right: Number(dataMatch[8]),
          bottom: Number(dataMatch[9]),
        },
        sourceCrop: {
          left: Math.round(Number(dataMatch[10])),
          top: Math.round(Number(dataMatch[11])),
          right: Math.round(Number(dataMatch[12])),
          bottom: Math.round(Number(dataMatch[13])),
        },
        focused,
        frameRateCompatibility: "",
      });
      pendingName = null;
      continue;
    }

    // Non-empty non-separator line = layer name
    const trimmed = line.trim();
    if (trimmed.length > 0 && !SEPARATOR_RE.test(trimmed)) {
      pendingName = trimmed;
    }
  }

  return layers;
}

/**
 * Parse the "Layer Hierarchy" tree section.
 * Lines like: " ├─ Display 0 name="..."#49 pid=99a uid=3e8  [flags(0x2)]"
 */
export function parseLayerHierarchy(text: string): LayerHierarchyNode[] {
  const roots: LayerHierarchyNode[] = [];
  const stack: Array<{ node: LayerHierarchyNode; indent: number }> = [];
  const lines = text.split("\n");

  const NODE_RE = /^([\s│├└─]+)\s*(.+?)#(\d+)\s+pid=(\w+)\s+uid=(\w+)\s+\[flags\(([^)]*)\)\]/;

  for (const line of lines) {
    if (line.trim() === "ROOT") continue;

    const match = NODE_RE.exec(line);
    if (!match) continue;

    const indent = match[1].length;
    const node: LayerHierarchyNode = {
      name: match[2].trim(),
      id: Number(match[3]),
      pid: match[4],
      uid: match[5],
      flags: match[6],
      children: [],
      depth: 0,
    };

    // Find parent in stack
    while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
      stack.pop();
    }

    if (stack.length === 0) {
      node.depth = 0;
      roots.push(node);
    } else {
      const parent = stack[stack.length - 1].node;
      node.depth = parent.depth + 1;
      parent.children.push(node);
    }

    stack.push({ node, indent });
  }

  return roots;
}

/**
 * Parse the "LayerFECompositionState list" section.
 * Each entry starts with "+ LayerFE (name#id)" followed by indented properties.
 */
export function parseLayerFEStates(lines: string[]): LayerFEState[] {
  const states: LayerFEState[] = [];
  let current: Partial<LayerFEState> | null = null;

  const LAYER_FE_RE = /^\+\s+LayerFE\s+\((.+)\)$/;

  for (const line of lines) {
    const feMatch = LAYER_FE_RE.exec(line);
    if (feMatch) {
      if (current?.name) {
        states.push(current as LayerFEState);
      }
      current = {
        name: feMatch[1].trim(),
        layerStack: 0,
        isSecure: false,
        geomLayerTransform: "",
        geomBufferSize: { left: 0, top: 0, right: 0, bottom: 0 },
        geomContentCrop: { left: 0, top: 0, right: 0, bottom: 0 },
        geomCrop: { left: 0, top: 0, right: 0, bottom: 0 },
        geomLayerBounds: { left: 0, top: 0, right: 0, bottom: 0 },
        blend: "NONE",
        alpha: 1,
        backgroundBlurRadius: 0,
        compositionType: "DEVICE",
        hasBuffer: false,
        color: [0, 0, 0],
        isOpaque: false,
        dataspace: "",
      };
      continue;
    }

    if (!current) continue;

    const layerStackMatch = /layerStack=(\d+)/.exec(line);
    if (layerStackMatch) current.layerStack = Number(layerStackMatch[1]);

    const alphaMatch = /\balpha=([\d.]+)/.exec(line);
    if (alphaMatch) current.alpha = Number(alphaMatch[1]);

    const blendMatch = /blend=(NONE|PREMULTIPLIED|COVERAGE)/.exec(line);
    if (blendMatch) current.blend = blendMatch[1] as LayerFEState["blend"];

    const compMatch = /compositionType=(DEVICE|CLIENT|SOLID_COLOR|CURSOR|SIDEBAND)/.exec(line);
    if (compMatch) current.compositionType = compMatch[1] as LayerFEState["compositionType"];

    const isOpaqueMatch = /isOpaque=(true|false)/.exec(line);
    if (isOpaqueMatch) current.isOpaque = isOpaqueMatch[1] === "true";

    const hasBufferMatch = /hasBuffer=(true|false)/.exec(line);
    if (hasBufferMatch) current.hasBuffer = hasBufferMatch[1] === "true";

    const dataspaceMatch = /dataspace=(\S+)/.exec(line);
    if (dataspaceMatch) current.dataspace = dataspaceMatch[1];

    const transformMatch = /geomLayerTransform=(\S+)/.exec(line);
    if (transformMatch) current.geomLayerTransform = transformMatch[1];
  }

  if (current?.name) {
    states.push(current as LayerFEState);
  }

  return states;
}

/**
 * Parse display info from the "Pacesetter Display" section.
 */
export function parseDisplayInfo(lines: string[]): DisplayInfo | null {
  const text = lines.join("\n");
  if (!text.trim()) return null;

  const displayIdMatch = /Display\s+(\d+)/.exec(text);
  const modeIdMatch = /activeMode=\{id=(\d+),\s*hwcId=(\d+)/.exec(text);
  const resolutionMatch = /resolution=(\d+)x(\d+)/.exec(text);
  const vsyncMatch = /vsyncRate=([\d.]+)\s*Hz/.exec(text);
  const dpiMatch = /dpi=([\d.]+)x([\d.]+)/.exec(text);

  const activeMode: DisplayMode | undefined = modeIdMatch
    ? {
        id: Number(modeIdMatch[1]),
        hwcId: Number(modeIdMatch[2]),
        resolution: resolutionMatch ? `${resolutionMatch[1]}x${resolutionMatch[2]}` : "",
        vsyncRate: vsyncMatch ? Number(vsyncMatch[1]) : 0,
        dpi: dpiMatch ? `${dpiMatch[1]}x${dpiMatch[2]}` : "",
      }
    : undefined;

  return {
    displayId: displayIdMatch ? Number(displayIdMatch[1]) : 0,
    resolution: {
      width: resolutionMatch ? Number(resolutionMatch[1]) : 1080,
      height: resolutionMatch ? Number(resolutionMatch[2]) : 2340,
    },
    dpi: {
      x: dpiMatch ? Number(dpiMatch[1]) : 0,
      y: dpiMatch ? Number(dpiMatch[2]) : 0,
    },
    rotation: 0,
    activeMode,
  };
}
