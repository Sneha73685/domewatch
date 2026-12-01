import { lazy } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { MongoDBProvider } from "@/context/MongoDBContext";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LazyRoute } from "@/components/LazyRoute";
import "./i18n/config";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Detection from "./pages/Detection";
import Countermeasures from "./pages/Countermeasures";
import Alerts from "./pages/Alerts";
import Operators from "./pages/Operators";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";

// Analytics is the only page using Recharts (about 40% of the JavaScript), so it
// is downloaded on first visit instead of with the rest of the app.
const Analytics = lazy(() => import("./pages/Analytics"));
// The detection pages are loaded on first visit for the same reason: they keep
// the initial bundle under Vite's 500 kB warning limit.
const CameraDetection = lazy(() => import("./pages/CameraDetection"));
const PhotoDetection = lazy(() => import("./pages/PhotoDetection"));
const VideoDetection = lazy(() => import("./pages/VideoDetection"));

const App = () => (
  <MongoDBProvider>
    <ThemeProvider>
      <TooltipProvider>
        <Sonner />
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/detection" element={<Detection />} />
            <Route path="/camera-detection" element={<LazyRoute><CameraDetection /></LazyRoute>} />
            <Route path="/photo-detection" element={<LazyRoute><PhotoDetection /></LazyRoute>} />
            <Route path="/video-detection" element={<LazyRoute><VideoDetection /></LazyRoute>} />
            <Route path="/countermeasures" element={<Countermeasures />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/analytics" element={<LazyRoute><Analytics /></LazyRoute>} />
            <Route path="/operators" element={<Operators />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </MongoDBProvider>
);

export default App;
