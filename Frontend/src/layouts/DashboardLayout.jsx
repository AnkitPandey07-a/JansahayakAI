import { useState } from "react";
import { Outlet } from "react-router";

import Navbar from "../components/layout/Navbar";
import Sidebar from "../components/layout/Sidebar";

function DashboardLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#f4f7fb]">
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      <div className="min-h-screen lg:pl-[272px]">
        <Navbar onMenuClick={() => setIsSidebarOpen(true)} />

        <main className="p-4 sm:p-6 lg:p-7">
          <Outlet />
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 py-5 sm:px-6 lg:px-8">
          <div className="mx-auto grid max-w-7xl gap-4 text-xs text-slate-500 sm:grid-cols-2 xl:grid-cols-4">
            <div className="font-semibold">
              🔒 Secure & Private
              <span className="mt-1 block font-normal">
                Your data is encrypted
              </span>
            </div>

            <div className="font-semibold">
              🌐 Multilingual Support
              <span className="mt-1 block font-normal">English | हिन्दी</span>
            </div>

            <div className="font-semibold">
              🎙 Voice Enabled
              <span className="mt-1 block font-normal">
                Talk, we&apos;ll help you
              </span>
            </div>

            <div className="font-semibold">
              🇮🇳 Made for Citizens, By Technology
              <span className="mt-1 block font-normal">
                Empowering India digitally
              </span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default DashboardLayout;
