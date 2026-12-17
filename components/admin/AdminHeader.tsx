"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { UserButton } from "@clerk/nextjs";
import { LogOut, Images } from "lucide-react";

interface AdminHeaderProps {
  onLogout: () => void;
}

export function AdminHeader({ onLogout }: AdminHeaderProps) {
  const access = useQuery(api.admin.getMyAdminAccess);
  const role = access?.isAdmin ? access.role : undefined;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs px-4 sm:px-6">
      {/* Left: Organization Logo + Gallery Section Label */}
      <div className="flex items-center gap-3 min-w-0">
        <Link href="/admin" className="flex items-center gap-2.5 shrink-0">
          <Image
            src="/UNIHOPE_LOGO.svg"
            alt="UNIHOPE Foundation"
            width={36}
            height={36}
            className="h-9 w-9 rounded-full border border-slate-200 bg-white object-contain p-0.5"
          />
          <div className="flex flex-col leading-none">
            <span className="text-sm font-extrabold tracking-tight text-[#012A5F]">
              UNIHOPE
            </span>
            <span className="mt-0.5 text-[10px] font-bold tracking-[0.16em] text-[#12715B] uppercase">
              Admin
            </span>
          </div>
        </Link>

        <div className="h-6 w-px bg-slate-200 hidden sm:block" />

        <div className="hidden sm:flex items-center gap-2 text-sm font-semibold text-[#012A5F] truncate">
          <Images className="h-4 w-4 text-[#12715B] shrink-0" />
          <span className="truncate">Gallery Management</span>
        </div>
      </div>

      {/* Right: Role Badge, Profile, Sign Out */}
      <div className="flex items-center gap-2.5 shrink-0">
        {role && (
          <div className="hidden sm:flex items-center rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#012A5F]">
              {role}
            </span>
          </div>
        )}

        <UserButton
          appearance={{
            elements: {
              avatarBox: "h-8 w-8",
            },
          }}
        />

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </header>
  );
}
