import { Layers } from "lucide-react";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-card/80 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="max-w-7xl mx-auto flex items-center gap-3 px-6 py-3">
          <div className="p-2 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-lg">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-foreground">Window Visualizer</h1>
            <p className="text-xs text-muted-foreground">Android Windowing System Log Visualization</p>
          </div>
        </div>
      </header>
      <main className="flex-1">
        {children}
      </main>
    </div>
  );
}
