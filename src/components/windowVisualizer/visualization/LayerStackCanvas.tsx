import { useMemo } from "react";
import type { HwcLayer } from "@/types/surfaceFlingerTypes";
import type { DisplayInfo } from "@/types/windowVisualizerTypes";
import { resolveLayerColor } from "@/components/insets/layerColors";

interface LayerStackCanvasProps {
  layers: HwcLayer[];
  display: DisplayInfo;
  selectedLayer?: string | null;
  hoveredLayer?: string | null;
  showLabels?: boolean;
  showBounds?: boolean;
  onLayerHover?: (name: string | null) => void;
  onLayerClick?: (name: string | null) => void;
  className?: string;
}

export default function LayerStackCanvas({
  layers,
  display,
  selectedLayer,
  hoveredLayer,
  showLabels = true,
  showBounds = true,
  onLayerHover,
  onLayerClick,
  className,
}: LayerStackCanvasProps) {
  const { width, height } = display.resolution;
  const activeLayer = selectedLayer ?? hoveredLayer;
  const hasFocus = Boolean(activeLayer);

  const sortedLayers = useMemo(() => {
    return [...layers].sort((a, b) => a.zOrder - b.zOrder);
  }, [layers]);

  const dimFill = "rgba(148, 163, 184, 0.12)";
  const dimStroke = "rgba(148, 163, 184, 0.4)";

  return (
    <div className={className}>
      <div
        className="mx-auto w-full max-w-[640px] max-h-[420px]"
        style={{ aspectRatio: `${width} / ${height}`, maxHeight: "420px" }}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-full w-full rounded-lg border border-border bg-background"
        >
          {/* Display frame border */}
          <rect x={0} y={0} width={width} height={height} fill="transparent" stroke="#475569" strokeWidth={2} />

          {/* Render layers bottom-to-top */}
          {sortedLayers.map((layer, index) => {
            const { displayFrame } = layer;
            const x = displayFrame.left;
            const y = displayFrame.top;
            const w = displayFrame.right - displayFrame.left;
            const h = displayFrame.bottom - displayFrame.top;

            if (w <= 0 || h <= 0) return null;

            const color = resolveLayerColor(layer.windowType, layer.name);
            const isActive = !hasFocus || activeLayer === layer.name;
            const isSelected = selectedLayer === layer.name;

            return (
              <g
                key={`layer-${index}-${layer.name}`}
                onMouseEnter={() => onLayerHover?.(layer.name)}
                onMouseLeave={() => onLayerHover?.(null)}
                onClick={() => onLayerClick?.(selectedLayer === layer.name ? null : layer.name)}
                className="cursor-pointer"
              >
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  fill={hasFocus && !isActive ? dimFill : color.fill}
                  stroke={hasFocus && !isActive ? dimStroke : color.stroke}
                  strokeWidth={isSelected ? 3 : 2}
                  opacity={isActive ? 1 : 0.12}
                />
                {showBounds && isActive && (
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    fill="none"
                    stroke={color.stroke}
                    strokeWidth={1}
                    strokeDasharray="4 2"
                    opacity={0.5}
                  />
                )}
                {showLabels && isActive && w > 60 && h > 24 && (
                  <text
                    x={x + 4}
                    y={y + 14}
                    fontSize={11}
                    fill={color.stroke}
                    opacity={0.9}
                    style={{ pointerEvents: "none" }}
                  >
                    {truncateName(layer.name, w)}
                  </text>
                )}
              </g>
            );
          })}

          {/* Focused layer indicator */}
          {layers.find(l => l.focused) && (
            <text
              x={4}
              y={height - 6}
              fontSize={10}
              fill="#94a3b8"
              opacity={0.7}
            >
              * = focused
            </text>
          )}
        </svg>
      </div>
    </div>
  );
}

function truncateName(name: string, maxWidth: number): string {
  const maxChars = Math.floor(maxWidth / 7);
  if (name.length <= maxChars) return name;
  // Extract the short name (after last / or before $)
  const shortMatch = /[/$]([^/$]+?)(?:#\d+)?$/.exec(name);
  const short = shortMatch ? shortMatch[1] : name;
  return short.length <= maxChars ? short : short.slice(0, maxChars - 1) + "\u2026";
}
