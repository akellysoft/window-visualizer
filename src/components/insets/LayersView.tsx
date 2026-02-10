import { useState } from "react";
import LayerCanvas from "@/components/insets/LayerCanvas";
import LayerStackPanel from "@/components/insets/LayerStackPanel";
import LayerDetailPanel from "@/components/insets/LayerDetailPanel";
import type { HwcLayer } from "@/components/insets/LayerStackPanel";

interface LayersViewProps {
  displayWidth: number;
  displayHeight: number;
  layers: HwcLayer[];
  className?: string;
}

export default function LayersView({ displayWidth, displayHeight, layers, className }: LayersViewProps) {
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [hoveredLayerId, setHoveredLayerId] = useState<string | null>(null);

  const selectedLayer = layers.find((l) => l.id === selectedLayerId) ?? null;

  return (
    <div className={`space-y-4 ${className ?? ""}`}>
      {/* Top: Canvas + Layer stack side by side */}
      <div className="grid gap-4 lg:grid-cols-[1fr,320px]">
        {/* Canvas */}
        <div>
          <LayerCanvas
            displayWidth={displayWidth}
            displayHeight={displayHeight}
            layers={layers}
            hoveredLayerId={hoveredLayerId}
            selectedLayerId={selectedLayerId}
          />
        </div>

        {/* Layer stack */}
        <div className="border border-border rounded-lg overflow-hidden h-[420px]">
          <LayerStackPanel
            layers={layers}
            selectedLayerId={selectedLayerId}
            hoveredLayerId={hoveredLayerId}
            onSelectLayer={setSelectedLayerId}
            onHoverLayer={setHoveredLayerId}
            className="h-full"
          />
        </div>
      </div>

      {/* Bottom: Detail panel (shown when a layer is selected) */}
      {selectedLayer && (
        <LayerDetailPanel
          layer={selectedLayer}
          onClose={() => setSelectedLayerId(null)}
        />
      )}
    </div>
  );
}
