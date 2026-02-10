import { resolveLayerColor } from "@/components/insets/layerColors";
import type { HwcLayer } from "@/components/insets/LayerStackPanel";

interface LayerCanvasProps {
  /** Device display dimensions (width x height). */
  displayWidth: number;
  displayHeight: number;
  /** HWC layers to render (sorted by z-order). */
  layers: HwcLayer[];
  /** Currently hovered layer id. */
  hoveredLayerId?: string | null;
  /** Currently selected layer id. */
  selectedLayerId?: string | null;
  className?: string;
}

const dimFill = "rgba(148, 163, 184, 0.12)";
const dimStroke = "rgba(148, 163, 184, 0.4)";

function shortLabel(name: string): string {
  const parts = name.split("/");
  const last = parts[parts.length - 1];
  const cleaned = last.replace(/\$[^#]*/, "").replace(/#\d+$/, "").trim();
  return cleaned.length > 20 ? cleaned.slice(0, 20) + "..." : cleaned;
}

export default function LayerCanvas({
  displayWidth,
  displayHeight,
  layers,
  hoveredLayerId,
  selectedLayerId,
  className,
}: LayerCanvasProps) {
  if (displayWidth <= 0 || displayHeight <= 0) return null;

  const activeId = selectedLayerId ?? hoveredLayerId;
  const hasFocus = Boolean(activeId);

  // Sort by z-order ascending for rendering (bottom first)
  const sorted = [...layers].sort((a, b) => a.zOrder - b.zOrder);

  return (
    <div className={className}>
      <div
        className="mx-auto w-full max-w-[640px] max-h-[420px]"
        style={{ aspectRatio: `${displayWidth} / ${displayHeight}`, maxHeight: "420px" }}
      >
        <svg
          viewBox={`0 0 ${displayWidth} ${displayHeight}`}
          className="h-full w-full rounded-lg border border-border bg-background"
        >
          {/* Display frame outline */}
          <rect
            x={0}
            y={0}
            width={displayWidth}
            height={displayHeight}
            fill="transparent"
            stroke="#475569"
            strokeWidth={2}
          />

          {/* Layer rects */}
          {sorted.map((layer) => {
            const { displayFrame } = layer;
            const x = displayFrame.left;
            const y = displayFrame.top;
            const w = displayFrame.right - displayFrame.left;
            const h = displayFrame.bottom - displayFrame.top;

            if (w <= 0 || h <= 0) return null;

            const color = resolveLayerColor(layer.windowType, layer.name);
            const isActive = !hasFocus || activeId === layer.id;

            return (
              <g key={layer.id}>
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  fill={hasFocus && !isActive ? dimFill : color.fill}
                  stroke={hasFocus && !isActive ? dimStroke : color.stroke}
                  strokeWidth={isActive && hasFocus ? 3 : 2}
                  opacity={isActive ? 1 : 0.15}
                  className="transition-opacity duration-150"
                />
                {/* Label inside the rect for the active (or all if not focused) layer */}
                {isActive && w > 60 && h > 20 && (
                  <text
                    x={x + 4}
                    y={y + 14}
                    fontSize={11}
                    fill={color.stroke}
                    className="pointer-events-none select-none"
                    fontFamily="Inter, system-ui, sans-serif"
                  >
                    {shortLabel(layer.name)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
