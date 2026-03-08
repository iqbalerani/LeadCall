import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import LiveCallBanner from "../calls/LiveCallBanner";

export default function Layout() {
  return (
    <div className="min-h-screen p-4 md:p-6">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 lg:flex-row">
        <Sidebar />
        <main className="flex-1 space-y-4">
          <LiveCallBanner />
          <TopBar />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
