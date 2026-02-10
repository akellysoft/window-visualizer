import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import AppLayout from "@/components/layout/AppLayout";
import WindowVisualizerPage from "@/pages/WindowVisualizerPage";
import "./index.css";

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppLayout>
          <Routes>
            <Route path="/" element={<WindowVisualizerPage />} />
            <Route path="/window-visualizer" element={<WindowVisualizerPage />} />
          </Routes>
        </AppLayout>
        <Toaster position="bottom-right" richColors />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
