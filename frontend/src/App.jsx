import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/layout/Layout";
import Dashboard from "./pages/Dashboard";
import Leads from "./pages/Leads";
import Calls from "./pages/Calls";
import DemoPage from "./pages/DemoPage";
import Settings from "./pages/Settings";
import useStore from "./store/useStore";

export default function App() {
  const loadSettings = useStore((state) => state.loadSettings);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/leads" element={<Leads />} />
        <Route path="/calls" element={<Calls />} />
        <Route path="/demo" element={<DemoPage />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}
