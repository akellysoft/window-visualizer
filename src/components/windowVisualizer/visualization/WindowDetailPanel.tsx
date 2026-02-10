import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { WindowState } from "@/types/windowManagerTypes";
import { AppWindow } from "lucide-react";

interface WindowDetailPanelProps {
  window: WindowState;
}

export default function WindowDetailPanel({ window: win }: WindowDetailPanelProps) {
  const frame = win.frames.frame;
  const fw = frame.right - frame.left;
  const fh = frame.bottom - frame.top;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <AppWindow className="h-4 w-4" />
          윈도우 상세
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div>
          <div className="text-muted-foreground text-[11px] font-medium mb-1">Name</div>
          <div className="font-mono break-all">{win.name}</div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="text-muted-foreground text-[11px] font-medium mb-1">Window Type</div>
            <div>{win.windowType} ({win.windowTypeCode})</div>
          </div>
          <div>
            <div className="text-muted-foreground text-[11px] font-medium mb-1">Display ID</div>
            <div>{win.displayId}</div>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          <Badge variant={win.isVisible ? "default" : "outline"} className="text-[11px]">
            {win.visibility}
          </Badge>
          {win.hasSurface && (
            <Badge variant="outline" className="text-[11px]">
              hasSurface
            </Badge>
          )}
          {win.isOnScreen && (
            <Badge variant="outline" className="text-[11px] bg-green-50 text-green-700 border-green-200">
              onScreen
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="text-muted-foreground text-[11px] font-medium mb-1">Frame</div>
            <div className="font-mono text-[11px]">
              [{frame.left}, {frame.top}] - [{frame.right}, {frame.bottom}]
            </div>
            <div className="text-muted-foreground text-[11px]">{fw} x {fh}</div>
          </div>
          <div>
            <div className="text-muted-foreground text-[11px] font-medium mb-1">Requested Size</div>
            <div className="font-mono text-[11px]">
              {win.requestedSize.width} x {win.requestedSize.height}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="text-muted-foreground text-[11px] font-medium mb-1">Base Layer</div>
            <div>{win.baseLayer}</div>
          </div>
          <div>
            <div className="text-muted-foreground text-[11px] font-medium mb-1">Sub Layer</div>
            <div>{win.subLayer}</div>
          </div>
        </div>

        <div>
          <div className="text-muted-foreground text-[11px] font-medium mb-1">Package</div>
          <div className="font-mono">{win.packageName}</div>
        </div>

        <div>
          <div className="text-muted-foreground text-[11px] font-medium mb-1">Owner UID</div>
          <div>{win.ownerUid}</div>
        </div>

        {win.providedInsets && win.providedInsets.length > 0 && (
          <div>
            <div className="text-muted-foreground text-[11px] font-medium mb-1">
              Provided Insets ({win.providedInsets.length})
            </div>
            <div className="space-y-1">
              {win.providedInsets.map((inset, i) => (
                <div key={i} className="font-mono text-[11px]">
                  {inset.type} ({inset.source})
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <div className="text-muted-foreground text-[11px] font-medium mb-1">Animator State</div>
          <div className="flex gap-1.5 flex-wrap">
            <Badge variant="outline" className="text-[10px]">
              {win.animator.drawState || "UNKNOWN"}
            </Badge>
            {win.animator.shown && (
              <Badge variant="outline" className="text-[10px] bg-green-50 text-green-700 border-green-200">
                shown
              </Badge>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
