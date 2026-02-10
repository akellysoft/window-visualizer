/**
 * SurfaceFlinger dump parser.
 * Parses SurfaceFlinger layer hierarchy, HWC layer table, composition state,
 * and display info from `dumpsys SurfaceFlinger` output.
 */

import { parseRect, parseFrame } from './shared.js';

// --- Regex patterns from architecture plan ---

// Composition list: "  Layer [79] Wallpaper BBQ wrapper 7_systemlock#79"
const COMPOSITION_LAYER_RE = /^\s*Layer\s+\[(\d+)\]\s+(.+)$/;

// HWC data row
const HWC_DATA_RE = /^\s*(-?\d+)\s*\|\s*(-?\d+)\s*\|\s*(-?\d+)\s*\|\s*(\w+)\s*\|\s*(-?\d+)\s*\|\s*(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s*\|\s*(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)/;

// Layer hierarchy node
const HIERARCHY_NODE_RE = /#(\d+)\s+pid=([0-9a-fA-F]+)\s+uid=([0-9a-fA-F]+)\s*(?:\[flags\(([^)]*)\)\])?/;

// LayerFE entry
const LAYER_FE_RE = /\+\s*LayerFE\s*\(([^)]+)\)/;

/**
 * Parse the Composition List section.
 * Returns an array of SurfaceFlingerLayer objects.
 */
export function parseCompositionList(text) {
  const layers = [];
  const lines = text.split('\n');
  let currentLayer = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const layerMatch = COMPOSITION_LAYER_RE.exec(line);

    if (layerMatch) {
      if (currentLayer) layers.push(currentLayer);
      currentLayer = {
        layerIndex: parseInt(layerMatch[1], 10),
        name: layerMatch[2].trim(),
        visibleReason: '',
        bounds: null,
        transform: null,
        frameRate: null,
        metadata: {},
      };
      continue;
    }

    if (!currentLayer) continue;

    const trimmed = line.trim();

    // visible reason
    if (trimmed.startsWith('visible reason=')) {
      currentLayer.visibleReason = trimmed.replace('visible reason=', '');
    }

    // invisible reason
    if (trimmed.startsWith('invisible reason=') || trimmed.startsWith('hidden by')) {
      currentLayer.invisible = true;
      currentLayer.invisibleReason = trimmed;
    }

    // bounds
    const boundsMatch = trimmed.match(/bounds=\{(-?\d+),(-?\d+),(-?\d+),(-?\d+)\}/);
    if (boundsMatch) {
      currentLayer.bounds = {
        left: parseInt(boundsMatch[1], 10),
        top: parseInt(boundsMatch[2], 10),
        right: parseInt(boundsMatch[3], 10),
        bottom: parseInt(boundsMatch[4], 10),
      };
    }

    // transform
    const transformMatch = trimmed.match(/toDisplayTransform=\{([^}]+)\}/);
    if (transformMatch) {
      currentLayer.transform = transformMatch[1];
    }

    // frameRate
    const frMatch = trimmed.match(/frameRate:\s*([\d.]+)\s*Hz,\s*category:\s*(\w+),\s*selectionStrategy:\s*(\w+)/);
    if (frMatch) {
      currentLayer.frameRate = {
        hz: parseFloat(frMatch[1]),
        category: frMatch[2],
        strategy: frMatch[3],
      };
    }
  }

  if (currentLayer) layers.push(currentLayer);
  return layers;
}

/**
 * Parse the HWC layers table.
 * Returns an array of HwcLayer objects.
 */
export function parseHwcLayers(text) {
  const layers = [];
  const hwcMatch = text.match(/Display\s+\d+\s+\(active\)\s+HWC layers:/);
  if (!hwcMatch) return layers;

  const startPos = hwcMatch.index + hwcMatch[0].length;
  const sectionText = text.slice(startPos);
  const lines = sectionText.split('\n');

  let i = 0;
  // Skip header
  while (i < lines.length && (lines[i].trim().startsWith('---') || lines[i].trim().startsWith('Layer name') || lines[i].trim().includes('Z |'))) {
    i++;
  }

  let currentName = null;
  for (; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) continue;
    if (trimmed.startsWith('---------') && trimmed.includes('Effect')) break;
    if (trimmed.startsWith('SurfaceFlinger')) break;
    if (trimmed.startsWith('---')) continue;

    const dataMatch = HWC_DATA_RE.exec(trimmed);
    if (dataMatch && currentName) {
      // Check for [*] focused indicator
      const focused = line.includes('[*]');

      // Extract frame rate compatibility
      const frcMatch = line.match(/\|\s*(\w+)\s*\|[^|]*$/);

      layers.push({
        name: currentName,
        zOrder: parseInt(dataMatch[1], 10),
        windowType: parseInt(dataMatch[2], 10),
        layerClass: parseInt(dataMatch[3], 10),
        compositionType: dataMatch[4],
        transform: parseInt(dataMatch[5], 10),
        displayFrame: {
          left: parseInt(dataMatch[6], 10),
          top: parseInt(dataMatch[7], 10),
          right: parseInt(dataMatch[8], 10),
          bottom: parseInt(dataMatch[9], 10),
        },
        sourceCrop: {
          left: parseFloat(dataMatch[10]),
          top: parseFloat(dataMatch[11]),
          right: parseFloat(dataMatch[12]),
          bottom: parseFloat(dataMatch[13]),
        },
        focused,
        frameRateCompatibility: frcMatch ? frcMatch[1] : 'Default',
      });
      currentName = null;
    } else if (!trimmed.startsWith('---')) {
      currentName = trimmed;
    }
  }

  return layers;
}

/**
 * Parse the Layer Hierarchy tree.
 * Returns a LayerHierarchyNode tree.
 */
export function parseLayerHierarchy(text) {
  const hierarchyStart = text.indexOf('Layer Hierarchy');
  if (hierarchyStart === -1) return null;

  const afterStart = text.indexOf('\n', hierarchyStart);
  if (afterStart === -1) return null;

  // Find end: "Offscreen Hierarchy" or next major section
  let endPos = text.indexOf('Offscreen Hierarchy', afterStart);
  if (endPos === -1) endPos = text.indexOf('\n\n\n', afterStart);
  if (endPos === -1) endPos = afterStart + 10000;

  const section = text.slice(afterStart, endPos);
  const lines = section.split('\n');

  const root = { name: 'ROOT', id: 0, pid: '', uid: '', flags: '', children: [], depth: -1 };
  const stack = [root];

  for (const line of lines) {
    if (line.trim() === 'ROOT' || line.trim() === '') continue;

    // Calculate depth by prefix length (tree characters)
    const contentStart = line.search(/[^\s│├└─ ]/);
    if (contentStart === -1) continue;

    const depth = Math.floor(contentStart / 3);
    const content = line.slice(contentStart).trim();

    const node = { name: content, id: 0, pid: '', uid: '', flags: '', children: [], depth };

    // Extract structured fields if available
    const nodeMatch = HIERARCHY_NODE_RE.exec(content);
    if (nodeMatch) {
      node.id = parseInt(nodeMatch[1], 10);
      node.pid = nodeMatch[2];
      node.uid = nodeMatch[3];
      node.flags = nodeMatch[4] || '';
    } else {
      const simpleId = content.match(/#(\d+)/);
      if (simpleId) node.id = parseInt(simpleId[1], 10);
    }

    while (stack.length > 1 && stack[stack.length - 1].depth >= depth) {
      stack.pop();
    }

    stack[stack.length - 1].children.push(node);
    stack.push(node);
  }

  return root;
}

/**
 * Parse the SurfaceFlinger Effects table.
 */
export function parseEffects(text) {
  const effects = [];
  const effectsStart = text.indexOf('---------SurfaceFlinger Effects--------');
  if (effectsStart === -1) return effects;

  const sectionText = text.slice(effectsStart);
  const lines = sectionText.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('---') || trimmed.startsWith('handle') || trimmed.startsWith('---------')) continue;

    const match = trimmed.match(/^\s*([0-9a-fA-F]+)\s*\|\s*([0-9a-fA-F]+)\s*\|\s*([^|]+?)\s*\|\s*(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s*\|\s*(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(.*)/);
    if (match) {
      effects.push({
        handle: match[1],
        transform: match[2],
        format: match[3].trim(),
        sourceCrop: {
          left: parseFloat(match[4]),
          top: parseFloat(match[5]),
          right: parseFloat(match[6]),
          bottom: parseFloat(match[7]),
        },
        visibleRegion: {
          left: parseInt(match[8], 10),
          top: parseInt(match[9], 10),
          right: parseInt(match[10], 10),
          bottom: parseInt(match[11], 10),
        },
        blur: parseInt(match[12], 10),
        name: match[14].trim(),
      });
    }

    if (trimmed === '' && effects.length > 0) break;
  }

  return effects;
}

/**
 * Parse display info from the Scheduler/Pacesetter section.
 */
export function parseDisplayInfo(text) {
  const info = {};

  // Display identification
  const displayIdMatch = text.match(/Display\s+(\d+)\s+\(HWC display (\d+)\)/);
  if (displayIdMatch) {
    info.displayId = parseInt(displayIdMatch[1], 10);
    info.hwcDisplayId = parseInt(displayIdMatch[2], 10);
  }

  // Active mode
  const activeModeMatch = text.match(/activeMode=\{id=(\d+),\s*hwcId=(\d+),\s*resolution=(\d+)x(\d+),\s*vsyncRate=([\d.]+)\s*Hz,\s*dpi=([\d.]+)x([\d.]+)/);
  if (activeModeMatch) {
    info.activeMode = {
      id: parseInt(activeModeMatch[1], 10),
      hwcId: parseInt(activeModeMatch[2], 10),
      resolution: `${activeModeMatch[3]}x${activeModeMatch[4]}`,
      vsyncRate: parseFloat(activeModeMatch[5]),
      dpi: `${activeModeMatch[6]}x${activeModeMatch[7]}`,
    };
    info.resolution = {
      width: parseInt(activeModeMatch[3], 10),
      height: parseInt(activeModeMatch[4], 10),
    };
    info.dpi = {
      x: parseFloat(activeModeMatch[6]),
      y: parseFloat(activeModeMatch[7]),
    };
  }

  // Render rate
  const renderRateMatch = text.match(/renderRate=([\d.]+)\s*Hz/);
  if (renderRateMatch) {
    info.renderRate = parseFloat(renderRateMatch[1]);
  }

  // Color mode
  const colorModeMatch = text.match(/Current color mode:\s*(\S+)\s*\((\d+)\)/);
  if (colorModeMatch) {
    info.colorMode = { name: colorModeMatch[1], value: parseInt(colorModeMatch[2], 10) };
  }

  // Wide color support
  const wideColorMatch = text.match(/Device supports wide color:\s*(\d)/);
  if (wideColorMatch) {
    info.supportsWideColor = wideColorMatch[1] === '1';
  }

  // Display modes
  info.displayModes = [];
  const modeRegex = /\{id=(\d+),\s*hwcId=(\d+),\s*resolution=(\d+x\d+),\s*vsyncRate=([\d.]+)\s*Hz,\s*dpi=([\d.]+x[\d.]+)/g;
  let modeMatch;
  while ((modeMatch = modeRegex.exec(text)) !== null) {
    info.displayModes.push({
      id: parseInt(modeMatch[1], 10),
      hwcId: parseInt(modeMatch[2], 10),
      resolution: modeMatch[3],
      vsyncRate: parseFloat(modeMatch[4]),
      dpi: modeMatch[5],
    });
  }

  return info;
}

/**
 * Parse LayerFE composition state entries.
 */
export function parseLayerFEStates(text) {
  const states = [];
  const regex = /\+\s*LayerFE\s*\(([^)]+)\)/g;
  let match;

  while ((match = regex.exec(text)) !== null) {
    const name = match[1];
    const startPos = match.index + match[0].length;
    const nextMatch = /\+\s*LayerFE\s*\(/.exec(text.slice(startPos));
    const endPos = nextMatch ? startPos + nextMatch.index : Math.min(startPos + 2000, text.length);
    const block = text.slice(startPos, endPos);

    const state = { name };

    // layerStack
    const stackMatch = block.match(/layerStack=(\d+)/);
    if (stackMatch) state.layerStack = parseInt(stackMatch[1], 10);

    // isSecure
    const secureMatch = block.match(/isSecure=(\w+)/);
    if (secureMatch) state.isSecure = secureMatch[1] === 'true';

    // geomLayerTransform
    const transformMatch = block.match(/geomLayerTransform\s+\(([^)]+)\)\s+\(([^)]+)\)/);
    if (transformMatch) {
      state.geomLayerTransform = `${transformMatch[1]} ${transformMatch[2]}`;
    }

    // geomBufferSize
    const bufSizeMatch = block.match(/geomBufferSize=\[(\d+)\s+(\d+)\s+(-?\d+)\s+(-?\d+)\]/);
    if (bufSizeMatch) {
      state.geomBufferSize = {
        left: parseInt(bufSizeMatch[1], 10), top: parseInt(bufSizeMatch[2], 10),
        right: parseInt(bufSizeMatch[3], 10), bottom: parseInt(bufSizeMatch[4], 10),
      };
    }

    // geomLayerBounds
    const boundsMatch = block.match(/geomLayerBounds=\[(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\]/);
    if (boundsMatch) {
      state.geomLayerBounds = {
        left: parseFloat(boundsMatch[1]), top: parseFloat(boundsMatch[2]),
        right: parseFloat(boundsMatch[3]), bottom: parseFloat(boundsMatch[4]),
      };
    }

    // blend
    const blendMatch = block.match(/blend=(\w+)\s*\((\d+)\)/);
    if (blendMatch) state.blend = blendMatch[1];

    // alpha
    const alphaMatch = block.match(/alpha=([\d.]+)/);
    if (alphaMatch) state.alpha = parseFloat(alphaMatch[1]);

    // backgroundBlurRadius
    const blurMatch = block.match(/backgroundBlurRadius=(\d+)/);
    if (blurMatch) state.backgroundBlurRadius = parseInt(blurMatch[1], 10);

    // composition type
    const compMatch = block.match(/composition type=(\w+)\s*\((\d+)\)/);
    if (compMatch) state.compositionType = compMatch[1];

    // hasBuffer
    const bufMatch = block.match(/buffer:\s*buffer=(0x\w+)/);
    if (bufMatch) state.hasBuffer = bufMatch[1] !== '0x0';

    // color
    const colorMatch = block.match(/color=\[(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\]/);
    if (colorMatch) {
      state.color = [parseFloat(colorMatch[1]), parseFloat(colorMatch[2]), parseFloat(colorMatch[3])];
    }

    // isOpaque
    const opaqueMatch = block.match(/isOpaque=(\w+)/);
    if (opaqueMatch) state.isOpaque = opaqueMatch[1] === 'true';

    // dataspace
    const dsMatch = block.match(/dataspace=(\w+)/);
    if (dsMatch) state.dataspace = dsMatch[1];

    states.push(state);
  }

  return states;
}

/**
 * Full SurfaceFlinger dump parser.
 * Parses all sections and returns combined result.
 */
export function parseSurfaceFlingerDump(text) {
  const warnings = [];
  const errors = [];

  const displayInfo = parseDisplayInfo(text);
  if (!displayInfo.activeMode) {
    warnings.push('Active display mode not found in dump');
  }

  const layerHierarchy = parseLayerHierarchy(text);
  if (!layerHierarchy) {
    warnings.push('Layer hierarchy not found in dump');
  }

  const hwcLayers = parseHwcLayers(text);
  if (hwcLayers.length === 0) {
    warnings.push('No HWC layers found in dump');
  }

  const compositionList = parseCompositionList(text);
  const effects = parseEffects(text);
  const layerFEStates = parseLayerFEStates(text);

  return {
    displayInfo,
    layerHierarchy,
    hwcLayers,
    compositionList,
    effects,
    layerFEStates,
    warnings,
    errors,
    timestamp: new Date().toISOString(),
  };
}
