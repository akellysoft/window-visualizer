import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { HwcLayer } from "@/types/surfaceFlingerTypes";
import { compositionTypeLabels, resolveLayerColor } from "@/components/insets/layerColors";
import { Layers } from "lucide-react";

interface LayerDetailPanelProps {
  layer: HwcLayer;
}

export default function LayerDetailPanel({ layer }: LayerDetailPanelProps) {
  const color = resolveLayerColor(layer.windowType, layer.name);
  const { displayFrame, sourceCrop } = layer;
  const fw = displayFrame.right - displayFrame.left;
  const fh = displayFrame.bottom - displayFrame.top;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: color.stroke }} />
          <Layers className="h-4 w-4" />
          레이어 상세
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div>
          <div className="text-muted-foreground text-[11px] font-medium mb-1">Name</div>
          <div className="font-mono break-all">{layer.name}</div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="text-muted-foreground text-[11px] font-medium mb-1">Z-Order</div>
            <div>{layer.zOrder}</div>
          </div>
          <div>
            <div className="text-muted-foreground text-[11px] font-medium mb-1">Window Type</div>
            <div>{layer.windowType}</div>
          </div>
        </div>

        <div>
          <div className="text-muted-foreground text-[11px] font-medium mb-1">Composition</div>
          <Badge variant="outline" className="text-[11px]">
            {compositionTypeLabels[layer.compositionType] ?? layer.compositionType}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="text-muted-foreground text-[11px] font-medium mb-1">Display Frame</div>
            <div className="font-mono text-[11px]">
              [{displayFrame.left}, {displayFrame.top}] - [{displayFrame.right}, {displayFrame.bottom}]
            </div>
            <div className="text-muted-foreground text-[11px]">{fw} x {fh}</div>
          </div>
          <div>
            <div className="text-muted-foreground text-[11px] font-medium mb-1">Source Crop</div>
            <div className="font-mono text-[11px]">
              [{sourceCrop.left}, {sourceCrop.top}] - [{sourceCrop.right}, {sourceCrop.bottom}]
            </div>
          </div>
        </div>

        {layer.focused && (
          <Badge className="bg-blue-100 text-blue-700 border-blue-200" variant="outline">
            Focused
          </Badge>
        )}
      </CardContent>
    </Card>
  );
}
