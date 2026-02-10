import { useMemo } from "react";
import type { WindowState } from "@/types/windowManagerTypes";
import type { DisplayInfo } from "@/types/windowVisualizerTypes";

interface WindowFrameCanvasProps {
  windows: WindowState[];
  display: DisplayInfo;
  selectedWindow?: string | null;
  hoveredWindow?: string | null;
  showLabels?: boolean;
  onWindowHover?: (hash: string | null) => void;
  onWindowClick?: (hash: string | null) => void;
  className?: string;
}

const WINDOW_TYPE_COLORS: Record<string, { stroke: string; fill: string }> = {
  BASE_APPLICATION: { stroke: "#3b82f6", fill: "rgba(59, 130, 246, 0.22)" },
  APPLICATION: { stroke: "#8b5cf6", fill: "rgba(139, 92, 246, 0.22)" },
  STATUS_BAR: { stroke: "#16a34a", fill: "rgba(22, 163, 74, 0.25)" },
  NAVIGATION_BAR: { stroke: "#2563eb", fill: "rgba(37, 99, 235, 0.25)" },
  NAVIGATION_BAR_PANEL: { stroke: "#f97316", fill: "rgba(249, 115, 22, 0.22)" },
  INPUT_METHOD: { stroke: "#ec4899", fill: "rgba(236, 72, 153, 0.22)" },
  WALLPAPER: { stroke: "#34d399", fill: "rgba(52, 211, 153, 0.18)" },
  SYSTEM_DIALOG: { stroke: "#f59e0b", fill: "rgba(245, 158, 11, 0.22)" },
  TOAST: { stroke: "#94a3b8", fill: "rgba(148, 163, 184, 0.18)" },
};

const FALLBACK_COLOR = { stroke: "#94a3b8", fill: "rgba(148, 163, 184, 0.15)" };

function resolveWindowColor(windowType: string): { stroke: string; fill: string } {
  return WINDOW_TYPE_COLORS[windowType] ?? FALLBACK_COLOR;
}

export default function WindowFrameCanvas({
  windows,
  display,
  selectedWindow,
  hoveredWindow,
  showLabels = true,
  onWindowHover,
  onWindowClick,
  className,
}: WindowFrameCanvasProps) {
  const { width, height } = display.resolution;
  const activeWindow = selectedWindow ?? hoveredWindow;
  const hasFocus = Boolean(activeWindow);

  const visibleWindows = useMemo(() => {
    return windows.filter((w) => {
      const frame = w.frames.frame;
      const fw = frame.right - frame.left;
      const fh = frame.bottom - frame.top;
      return fw > 0 && fh > 0 && w.hasSurface;
    });
  }, [windows]);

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
          <rect x={0} y={0} width={width} height={height} fill="transparent" stroke="#475569" strokeWidth={2} />

          {visibleWindows.map((window) => {
            const frame = window.frames.frame;
            const x = frame.left;
            const y = frame.top;
            const w = frame.right - frame.left;
            const h = frame.bottom - frame.top;

            const color = resolveWindowColor(window.windowType);
            const isActive = !hasFocus || activeWindow === window.windowHash;
            const isSelected = selectedWindow === window.windowHash;

            return (
              <g
                key={window.windowHash}
                onMouseEnter={() => onWindowHover?.(window.windowHash)}
                onMouseLeave={() => onWindowHover?.(null)}
                onClick={() => onWindowClick?.(selectedWindow === window.windowHash ? null : window.windowHash)}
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
                {showLabels && isActive && w > 80 && h > 24 && (
                  <text
                    x={x + 4}
                    y={y + 14}
                    fontSize={11}
                    fill={color.stroke}
                    opacity={0.9}
                    style={{ pointerEvents: "none" }}
                  >
                    {truncateWindowName(window.name, w)}
                  </text>
                )}
                {isActive && (
                  <text
                    x={x + 4}
                    y={y + h - 4}
                    fontSize={9}
                    fill={color.stroke}
                    opacity={0.6}
                    style={{ pointerEvents: "none" }}
                  >
                    {`${w}x${h} ${window.windowType}`}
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

function truncateWindowName(name: string, maxWidth: number): string {
  const maxChars = Math.floor(maxWidth / 7);
  // Extract activity name from full component name
  const activityMatch = /\/\.?([^/]+?)$/.exec(name);
  const shortName = activityMatch ? activityMatch[1] : name;
  if (shortName.length <= maxChars) return shortName;
  return shortName.slice(0, maxChars - 1) + "\u2026";
}
