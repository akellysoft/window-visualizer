import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Layers, AppWindow, LayoutGrid, GitBranch, Combine } from "lucide-react";
import type { ReactNode } from "react";

export type VisualizationTab = "layers" | "windows" | "insets" | "hierarchy" | "combined";

interface TabNavProps {
  activeTab: VisualizationTab;
  onTabChange: (tab: VisualizationTab) => void;
  layerCount?: number;
  windowCount?: number;
  insetsCount?: number;
  children: Record<VisualizationTab, ReactNode>;
  className?: string;
}

export default function TabNav({
  activeTab,
  onTabChange,
  layerCount,
  windowCount,
  insetsCount,
  children,
  className,
}: TabNavProps) {
  return (
    <Tabs
      value={activeTab}
      onValueChange={(v) => onTabChange(v as VisualizationTab)}
      className={className}
    >
      <TabsList className="border-b border-border w-full justify-start overflow-x-auto">
        <TabsTrigger value="layers" className="gap-2">
          <Layers className="h-4 w-4" />
          Layers
          {layerCount !== undefined && layerCount > 0 && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-0.5">
              {layerCount}
            </Badge>
          )}
        </TabsTrigger>
        <TabsTrigger value="windows" className="gap-2">
          <AppWindow className="h-4 w-4" />
          Windows
          {windowCount !== undefined && windowCount > 0 && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-0.5">
              {windowCount}
            </Badge>
          )}
        </TabsTrigger>
        <TabsTrigger value="insets" className="gap-2">
          <LayoutGrid className="h-4 w-4" />
          Insets
          {insetsCount !== undefined && insetsCount > 0 && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-0.5">
              {insetsCount}
            </Badge>
          )}
        </TabsTrigger>
        <TabsTrigger value="hierarchy" className="gap-2">
          <GitBranch className="h-4 w-4" />
          Hierarchy
        </TabsTrigger>
        <TabsTrigger value="combined" className="gap-2">
          <Combine className="h-4 w-4" />
          Combined
        </TabsTrigger>
      </TabsList>

      <TabsContent value="layers" className="mt-4">
        {children.layers}
      </TabsContent>
      <TabsContent value="windows" className="mt-4">
        {children.windows}
      </TabsContent>
      <TabsContent value="insets" className="mt-4">
        {children.insets}
      </TabsContent>
      <TabsContent value="hierarchy" className="mt-4">
        {children.hierarchy}
      </TabsContent>
      <TabsContent value="combined" className="mt-4">
        {children.combined}
      </TabsContent>
    </Tabs>
  );
}
