import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Eye, EyeOff, Layers, ChevronRight } from "lucide-react";
import { resolveLayerColor, compositionTypeLabels } from "@/components/insets/layerColors";
import type { Rect } from "@/types/insets";

export interface HwcLayer {
  id: string;
  name: string;
  zOrder: number;
  windowType: number;
  layerClass: number;
  compositionType: string;
  transform: number;
  displayFrame: Rect;
  sourceCrop: { left: number; top: number; right: number; bottom: number };
  focused: boolean;
  visible: boolean;
}

interface LayerStackPanelProps {
  layers: HwcLayer[];
  selectedLayerId: string | null;
  hoveredLayerId: string | null;
  onSelectLayer: (id: string | null) => void;
  onHoverLayer: (id: string | null) => void;
  className?: string;
}

function shortName(fullName: string): string {
  // Extract the meaningful part (after last / and before $ or #)
  const parts = fullName.split("/");
  const last = parts[parts.length - 1];
  const cleaned = last.replace(/\$[^#]*/, "").replace(/#\d+$/, "");
  return cleaned.length > 30 ? cleaned.slice(0, 30) + "..." : cleaned;
}

function frameSize(rect: Rect): string {
  return `${rect.right - rect.left}x${rect.bottom - rect.top}`;
}

export default function LayerStackPanel({
  layers,
  selectedLayerId,
  hoveredLayerId,
  onSelectLayer,
  onHoverLayer,
  className,
}: LayerStackPanelProps) {
  const [showInvisible, setShowInvisible] = useState(false);

  const visibleLayers = showInvisible ? layers : layers.filter((l) => l.visible);
  // Sort by Z order descending (top layers first)
  const sortedLayers = [...visibleLayers].sort((a, b) => b.zOrder - a.zOrder);

  return (
    <div className={`flex flex-col ${className ?? ""}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Layers className="h-4 w-4" />
          <span>레이어 스택 / Layer Stack</span>
          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
            {sortedLayers.length}
          </Badge>
        </div>
        <button
          onClick={() => setShowInvisible((prev) => !prev)}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          title={showInvisible ? "보이는 레이어만 / Visible only" : "모든 레이어 / Show all"}
        >
          {showInvisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          {showInvisible ? "All" : "Visible"}
        </button>
      </div>

      {/* Layer list */}
      <ScrollArea className="flex-1">
        <TooltipProvider delayDuration={200}>
          <div className="divide-y divide-border">
            {sortedLayers.map((layer) => {
              const color = resolveLayerColor(layer.windowType, layer.name);
              const isSelected = selectedLayerId === layer.id;
              const isHovered = hoveredLayerId === layer.id;

              return (
                <div
                  key={layer.id}
                  className={`group flex items-stretch cursor-pointer transition-colors ${
                    isSelected
                      ? "bg-accent"
                      : isHovered
                        ? "bg-muted/60"
                        : "hover:bg-muted/40"
                  }`}
                  onClick={() => onSelectLayer(isSelected ? null : layer.id)}
                  onMouseEnter={() => onHoverLayer(layer.id)}
                  onMouseLeave={() => onHoverLayer(null)}
                >
                  {/* Color indicator */}
                  <div
                    className="w-1 shrink-0"
                    style={{ backgroundColor: color.stroke }}
                  />

                  {/* Content */}
                  <div className="flex-1 min-w-0 px-3 py-2 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="text-xs font-medium truncate">
                            {shortName(layer.name)}
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="right" className="max-w-xs text-xs break-all">
                          {layer.name}
                        </TooltipContent>
                      </Tooltip>
                      {layer.focused && (
                        <Badge variant="outline" className="text-[9px] px-1 py-0 border-blue-400 text-blue-500">
                          Focus
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                      <span>Z={layer.zOrder}</span>
                      <span>{compositionTypeLabels[layer.compositionType] ?? layer.compositionType}</span>
                      <span>{frameSize(layer.displayFrame)}</span>
                    </div>
                  </div>

                  {/* Expand indicator */}
                  <div className="flex items-center pr-2 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                    <ChevronRight className="h-3.5 w-3.5" />
                  </div>
                </div>
              );
            })}

            {sortedLayers.length === 0 && (
              <div className="py-8 text-center text-xs text-muted-foreground">
                레이어 데이터 없음 / No layer data
              </div>
            )}
          </div>
        </TooltipProvider>
      </ScrollArea>
    </div>
  );
}
