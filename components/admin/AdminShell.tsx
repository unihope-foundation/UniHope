"use client";

import React from "react";
import { useClerk } from "@clerk/nextjs";
import { AdminToastProvider } from "@/components/admin/admin-utils";
import { AdminHeader } from "@/components/admin/AdminHeader";

interface AdminShellProps {
  children: React.ReactNode;
}

export function AdminShell({ children }: AdminShellProps) {
  const { signOut } = useClerk();

  const handleLogout = () => {
    void signOut({ redirectUrl: "/sign-in" });
  };

  return (
    <AdminToastProvider>
      <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-slate-900">
        <AdminHeader onLogout={handleLogout} />
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1480px] w-full mx-auto">
          {children}
        </main>
      </div>
    </AdminToastProvider>
  );
}

export default AdminShell;
