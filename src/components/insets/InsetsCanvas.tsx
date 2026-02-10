import type { InsetsState, Rect } from "@/types/insets";
import { insetFallbackColor, insetTypeColors } from "@/components/insets/insetColors";

type InsetsCanvasProps = {
  state: InsetsState;
  className?: string;
  hoveredType?: string | null;
};

const toLocalRect = (rect: Rect, offsetX: number, offsetY: number) => ({
  x: rect.left + offsetX,
  y: rect.top + offsetY,
  width: rect.right - rect.left,
  height: rect.bottom - rect.top,
});

export default function InsetsCanvas({ state, className, hoveredType }: InsetsCanvasProps) {
  const frame = state.displayFrame;
  if (!frame) return null;

  const width = frame.right - frame.left;
  const height = frame.bottom - frame.top;
  const offsetX = -frame.left;
  const offsetY = -frame.top;

  const insets = state.displayCutout?.insets;
  const hasFocus = Boolean(hoveredType);
  const isDisplayCutoutActive = hoveredType === "displayCutout";
  const dimFill = "rgba(148, 163, 184, 0.18)";
  const dimStroke = "rgba(148, 163, 184, 0.6)";
  const insetRects = insets
    ? [
        { x: 0, y: 0, width, height: Math.max(0, insets.top) },
        { x: 0, y: Math.max(0, height - insets.bottom), width, height: Math.max(0, insets.bottom) },
        { x: 0, y: 0, width: Math.max(0, insets.left), height },
        { x: Math.max(0, width - insets.right), y: 0, width: Math.max(0, insets.right), height },
      ]
    : [];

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
        <rect x={0} y={0} width={width} height={height} fill="transparent" stroke="#475569" strokeWidth={2} />
        {/* Hover/click labels removed for cleaner interaction */}

        {insetRects.map((rect, index) => (
          <rect
            key={`inset-${index}`}
            x={rect.x}
            y={rect.y}
            width={rect.width}
            height={rect.height}
            fill={hasFocus && !isDisplayCutoutActive ? dimFill : "rgba(14, 165, 233, 0.35)"}
            stroke={hasFocus && !isDisplayCutoutActive ? dimStroke : "rgba(14, 165, 233, 0.95)"}
            strokeWidth={1.5}
            opacity={hasFocus && !isDisplayCutoutActive ? 0.12 : 1}
          />
        ))}

        {/* Cutout path intentionally hidden for clarity */}

        {state.sources.map((source, index) => {
          const local = toLocalRect(source.frame, offsetX, offsetY);
          const color = insetTypeColors[source.type] ?? insetFallbackColor;
          const isActive = !hoveredType || hoveredType === source.type;
          return (
            <rect
              key={`${source.id}-${index}`}
              x={local.x}
              y={local.y}
              width={local.width}
              height={local.height}
              fill={hasFocus && !isActive ? dimFill : color.fill}
              stroke={hasFocus && !isActive ? dimStroke : color.stroke}
              strokeWidth={2}
              opacity={isActive ? 1 : 0.12}
            />
          );
        })}

        {state.displayCutout?.boundingRects.map((rect, index) => {
          const local = toLocalRect(rect, offsetX, offsetY);
          const radius = Math.max(0, Math.min(local.width, local.height) / 2);
          const cx = local.x + local.width / 2;
          const cy = local.y + local.height / 2;
          if (radius <= 0) return null;
          return (
            <circle
              key={`cutout-${index}`}
              cx={cx}
              cy={cy}
              r={radius}
              fill="rgba(219, 39, 119, 0.4)"
              stroke="#db2777"
              strokeWidth={2}
              opacity={1}
            />
          );
        })}

        {/* RoundedCorners intentionally not rendered */}
        </svg>
      </div>
    </div>
  );
}
