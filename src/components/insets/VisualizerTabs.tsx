import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LayoutGrid, Layers, AppWindow, Clock } from "lucide-react";

interface VisualizerTabsProps {
  /** Content for the Insets tab. */
  insetsContent: React.ReactNode;
  /** Content for the Layers tab. */
  layersContent: React.ReactNode;
  /** Content for the Windows tab. */
  windowsContent: React.ReactNode;
  /** Content for the Timeline tab. */
  timelineContent: React.ReactNode;
  /** Number of insets sources parsed. */
  insetsCount?: number;
  /** Number of HWC layers. */
  layerCount?: number;
  /** Number of window entries. */
  windowCount?: number;
  /** Number of timeline events. */
  eventCount?: number;
  /** Default active tab. */
  defaultTab?: string;
  className?: string;
}

export default function VisualizerTabs({
  insetsContent,
  layersContent,
  windowsContent,
  timelineContent,
  insetsCount,
  layerCount,
  windowCount,
  eventCount,
  defaultTab = "insets",
  className,
}: VisualizerTabsProps) {
  return (
    <Card className={className}>
      <Tabs defaultValue={defaultTab}>
        <CardHeader className="pb-0">
          <TabsList className="border-b border-border w-full justify-start">
            <TabsTrigger value="insets" className="gap-2">
              <LayoutGrid className="h-4 w-4" />
              Insets
              {insetsCount !== undefined && insetsCount > 0 && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-1">
                  {insetsCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="layers" className="gap-2">
              <Layers className="h-4 w-4" />
              Layers
              {layerCount !== undefined && layerCount > 0 && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-1">
                  {layerCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="windows" className="gap-2">
              <AppWindow className="h-4 w-4" />
              Windows
              {windowCount !== undefined && windowCount > 0 && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-1">
                  {windowCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="timeline" className="gap-2">
              <Clock className="h-4 w-4" />
              Timeline
              {eventCount !== undefined && eventCount > 0 && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-1">
                  {eventCount}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
        </CardHeader>

        <CardContent className="pt-4">
          <TabsContent value="insets" className="mt-0">
            {insetsContent}
          </TabsContent>
          <TabsContent value="layers" className="mt-0">
            {layersContent}
          </TabsContent>
          <TabsContent value="windows" className="mt-0">
            {windowsContent}
          </TabsContent>
          <TabsContent value="timeline" className="mt-0">
            {timelineContent}
          </TabsContent>
        </CardContent>
      </Tabs>
    </Card>
  );
}
