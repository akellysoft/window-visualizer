import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Minus, ArrowRight, GitCompare } from "lucide-react";

export interface FieldChange {
  field: string;
  from: string;
  to: string;
}

export interface SnapshotDiff {
  addedLayers: string[];
  removedLayers: string[];
  changedLayers: Array<{ name: string; changes: FieldChange[] }>;
  addedWindows: string[];
  removedWindows: string[];
  changedWindows: Array<{ name: string; changes: FieldChange[] }>;
}

interface DiffViewProps {
  diff: SnapshotDiff | null;
  fromLabel?: string;
  toLabel?: string;
  className?: string;
}

function shortName(name: string): string {
  const parts = name.split("/");
  const last = parts[parts.length - 1];
  return last.replace(/#\d+$/, "").slice(0, 40);
}

export default function DiffView({ diff, fromLabel, toLabel, className }: DiffViewProps) {
  if (!diff) {
    return (
      <div className={`text-center py-8 text-xs text-muted-foreground ${className ?? ""}`}>
        두 스냅샷을 선택하여 비교하세요.
        <br />
        Select two snapshots to compare.
      </div>
    );
  }

  const totalChanges =
    diff.addedLayers.length +
    diff.removedLayers.length +
    diff.changedLayers.length +
    diff.addedWindows.length +
    diff.removedWindows.length +
    diff.changedWindows.length;

  return (
    <Card className={className}>
      <CardHeader className="py-3 px-4">
        <CardTitle className="flex items-center gap-2 text-sm">
          <GitCompare className="h-4 w-4" />
          스냅샷 비교 / Snapshot Diff
          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-1">
            {totalChanges} changes
          </Badge>
        </CardTitle>
        {(fromLabel || toLabel) && (
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-1">
            <span>{fromLabel ?? "A"}</span>
            <ArrowRight className="h-3 w-3" />
            <span>{toLabel ?? "B"}</span>
          </div>
        )}
      </CardHeader>
      <CardContent className="px-4 pb-4 pt-0">
        <ScrollArea className="max-h-[400px]">
          <div className="space-y-4">
            {/* Layers section */}
            {(diff.addedLayers.length > 0 || diff.removedLayers.length > 0 || diff.changedLayers.length > 0) && (
              <div className="space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Layers
                </div>

                {diff.addedLayers.map((name) => (
                  <div key={`add-l-${name}`} className="flex items-center gap-2 text-xs pl-2">
                    <Plus className="h-3 w-3 text-green-500 shrink-0" />
                    <span className="text-green-600 truncate">{shortName(name)}</span>
                    <Badge variant="outline" className="text-[9px] px-1 py-0 border-green-300 text-green-500">
                      added
                    </Badge>
                  </div>
                ))}

                {diff.removedLayers.map((name) => (
                  <div key={`rem-l-${name}`} className="flex items-center gap-2 text-xs pl-2">
                    <Minus className="h-3 w-3 text-red-500 shrink-0" />
                    <span className="text-red-500 line-through truncate">{shortName(name)}</span>
                    <Badge variant="outline" className="text-[9px] px-1 py-0 border-red-300 text-red-500">
                      removed
                    </Badge>
                  </div>
                ))}

                {diff.changedLayers.map(({ name, changes }) => (
                  <div key={`chg-l-${name}`} className="pl-2 space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <ArrowRight className="h-3 w-3 text-amber-500 shrink-0" />
                      <span className="font-medium truncate">{shortName(name)}</span>
                      <Badge variant="outline" className="text-[9px] px-1 py-0 border-amber-300 text-amber-600">
                        {changes.length} fields
                      </Badge>
                    </div>
                    <div className="pl-5 space-y-0.5">
                      {changes.map((c) => (
                        <div key={c.field} className="text-[10px] text-muted-foreground flex items-center gap-1.5">
                          <span className="font-medium text-foreground">{c.field}:</span>
                          <span className="line-through text-red-400">{c.from}</span>
                          <ArrowRight className="h-2.5 w-2.5" />
                          <span className="text-green-500">{c.to}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Windows section */}
            {(diff.addedWindows.length > 0 || diff.removedWindows.length > 0 || diff.changedWindows.length > 0) && (
              <div className="space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Windows
                </div>

                {diff.addedWindows.map((name) => (
                  <div key={`add-w-${name}`} className="flex items-center gap-2 text-xs pl-2">
                    <Plus className="h-3 w-3 text-green-500 shrink-0" />
                    <span className="text-green-600 truncate">{shortName(name)}</span>
                    <Badge variant="outline" className="text-[9px] px-1 py-0 border-green-300 text-green-500">
                      added
                    </Badge>
                  </div>
                ))}

                {diff.removedWindows.map((name) => (
                  <div key={`rem-w-${name}`} className="flex items-center gap-2 text-xs pl-2">
                    <Minus className="h-3 w-3 text-red-500 shrink-0" />
                    <span className="text-red-500 line-through truncate">{shortName(name)}</span>
                    <Badge variant="outline" className="text-[9px] px-1 py-0 border-red-300 text-red-500">
                      removed
                    </Badge>
                  </div>
                ))}

                {diff.changedWindows.map(({ name, changes }) => (
                  <div key={`chg-w-${name}`} className="pl-2 space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <ArrowRight className="h-3 w-3 text-amber-500 shrink-0" />
                      <span className="font-medium truncate">{shortName(name)}</span>
                      <Badge variant="outline" className="text-[9px] px-1 py-0 border-amber-300 text-amber-600">
                        {changes.length} fields
                      </Badge>
                    </div>
                    <div className="pl-5 space-y-0.5">
                      {changes.map((c) => (
                        <div key={c.field} className="text-[10px] text-muted-foreground flex items-center gap-1.5">
                          <span className="font-medium text-foreground">{c.field}:</span>
                          <span className="line-through text-red-400">{c.from}</span>
                          <ArrowRight className="h-2.5 w-2.5" />
                          <span className="text-green-500">{c.to}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {totalChanges === 0 && (
              <div className="py-6 text-center text-xs text-muted-foreground">
                변경 사항 없음 / No changes detected
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
