import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Info, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resolveLayerColor, compositionTypeLabels } from "@/components/insets/layerColors";
import type { HwcLayer } from "@/components/insets/LayerStackPanel";

interface LayerDetailPanelProps {
  layer: HwcLayer | null;
  onClose: () => void;
  className?: string;
}

function formatRect(r: { left: number; top: number; right: number; bottom: number }): string {
  return `[${r.left}, ${r.top}] - [${r.right}, ${r.bottom}]`;
}

function rectSize(r: { left: number; top: number; right: number; bottom: number }): string {
  return `${r.right - r.left} x ${r.bottom - r.top}`;
}

export default function LayerDetailPanel({ layer, onClose, className }: LayerDetailPanelProps) {
  if (!layer) return null;

  const color = resolveLayerColor(layer.windowType, layer.name);

  return (
    <Card className={`border-l-2 ${className ?? ""}`} style={{ borderLeftColor: color.stroke }}>
      <CardHeader className="py-3 px-4">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Info className="h-4 w-4 shrink-0" />
            <span className="truncate">{layer.name.replace(/#\d+$/, "")}</span>
          </CardTitle>
          <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={onClose}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="px-4 pb-4 pt-0">
        <div className="grid gap-3 text-xs">
          {/* Identification */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              식별 / Identification
            </div>
            <div className="grid grid-cols-[80px,1fr] gap-y-1 gap-x-2 pl-2">
              <span className="text-muted-foreground">ID</span>
              <span className="font-mono">{layer.id}</span>
              <span className="text-muted-foreground">Z-Order</span>
              <span>{layer.zOrder}</span>
              <span className="text-muted-foreground">Window Type</span>
              <span>{layer.windowType}</span>
              <span className="text-muted-foreground">Layer Class</span>
              <span>{layer.layerClass}</span>
            </div>
          </div>

          {/* Composition */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              합성 / Composition
            </div>
            <div className="grid grid-cols-[80px,1fr] gap-y-1 gap-x-2 pl-2">
              <span className="text-muted-foreground">Comp Type</span>
              <Badge variant="outline" className="w-fit text-[10px] px-1.5 py-0">
                {compositionTypeLabels[layer.compositionType] ?? layer.compositionType}
              </Badge>
              <span className="text-muted-foreground">Transform</span>
              <span>{layer.transform}</span>
            </div>
          </div>

          {/* Geometry */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              영역 / Geometry
            </div>
            <div className="grid grid-cols-[80px,1fr] gap-y-1 gap-x-2 pl-2">
              <span className="text-muted-foreground">Disp Frame</span>
              <span className="font-mono">{formatRect(layer.displayFrame)}</span>
              <span className="text-muted-foreground">Size</span>
              <span>{rectSize(layer.displayFrame)}</span>
              <span className="text-muted-foreground">Source Crop</span>
              <span className="font-mono">{formatRect(layer.sourceCrop)}</span>
              <span className="text-muted-foreground">Crop Size</span>
              <span>{rectSize(layer.sourceCrop)}</span>
            </div>
          </div>

          {/* State */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              상태 / State
            </div>
            <div className="flex items-center gap-2 pl-2">
              {layer.focused && (
                <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-blue-400 text-blue-500">
                  Focused
                </Badge>
              )}
              <Badge
                variant="outline"
                className={`text-[10px] px-1.5 py-0 ${
                  layer.visible
                    ? "border-green-400 text-green-600"
                    : "border-muted-foreground text-muted-foreground"
                }`}
              >
                {layer.visible ? "Visible" : "Hidden"}
              </Badge>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
