"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, MapPin, Phone, Mail, Clock, Lock } from "lucide-react";
import {
  createInitialFooterTriggerState,
  FOOTER_ADMIN_WINDOW_MS,
  registerFooterLogoClick,
  resetExpiredFooterTrigger,
} from "@/lib/footerAdminTrigger";

export interface FooterLink {
  label: string;
  href: string;
}

export interface SocialLink {
  icon: React.ReactNode;
  href: string;
  label: string;
}

export interface FooterProps {
  brandName?: string;
  subBrandName?: string;
  tagline?: React.ReactNode;
  officeTitle?: string;
  quickLinks?: FooterLink[];
  legalLinks?: FooterLink[];
  addressLines?: string[];
  phone?: string;
  email?: string;
  registrationText?: string;
  copyrightYear?: number | string;
  className?: string;
}

const DEFAULT_QUICK_LINKS: FooterLink[] = [
  { label: "Home", href: "/" },
  { label: "About the Trust", href: "/about" },
  { label: "Our Work & Focus Areas", href: "/our-work" },
  { label: "Volunteer Application", href: "/volunteer" },
  { label: "Statutory Donations", href: "/donate" },
];

const DEFAULT_LEGAL_LINKS: FooterLink[] = [
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms of Service", href: "/terms-of-service" },
];

const DEFAULT_ADDRESS_LINES = [
  "Vadapalani, Chennai, Tamil Nadu 600026, India",
];

// Clean SVGs for social media matching the screenshot
function InstagramIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function GlobeIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
      <path d="M2 12h20" />
    </svg>
  );
}

function YoutubeIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="20" height="15" x="2" y="4.5" rx="4" />
      <polygon points="10 9 15 12 10 15 10 9" fill="currentColor" stroke="none" />
    </svg>
  );
}

function XIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.41l-5.8-7.58-6.63 7.58H.48l8.6-9.83L0 1.15h7.6l5.24 6.93 6.06-6.93Zm-1.29 19.49h2.04L6.49 3.24H4.3l13.31 17.4Z" />
    </svg>
  );
}

function FacebookIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07c0 6.02 4.39 11.02 10.13 11.93v-8.44H7.08v-3.49h3.05V9.41c0-3.03 1.79-4.7 4.53-4.7 1.31 0 2.69.24 2.69.24v2.98h-1.51c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.09 24 18.09 24 12.07Z" />
    </svg>
  );
}

export function Footer({
  brandName = "UNIHOPE",
  subBrandName = "FOUNDATION",
  tagline = "A registered social and charitable trust committed to authentic social advancement, health accessibility, and grassroots community empowerment across Tamil Nadu.",
  officeTitle = "REGISTERED OFFICE",
  quickLinks = DEFAULT_QUICK_LINKS,
  legalLinks = DEFAULT_LEGAL_LINKS,
  addressLines = DEFAULT_ADDRESS_LINES,
  phone = "+91 91501 49339",
  email = "unihopefoundation.official@gmail.com",
  registrationText = "Registered Charitable Trust - Reg. No. R/Chennai North Joint I/Book-4/228/2026",
  copyrightYear = "2026",
  className = "",
}: FooterProps) {
  const pathname = usePathname();
  const [adminTrigger, setAdminTrigger] = useState(createInitialFooterTriggerState);

  useEffect(() => {
    if (adminTrigger.revealed || adminTrigger.windowStartMs === null) {
      return;
    }

    const remainingMs = Math.max(
      0,
      FOOTER_ADMIN_WINDOW_MS - (Date.now() - adminTrigger.windowStartMs),
    );
    const timer = setTimeout(() => {
      setAdminTrigger((prev) => resetExpiredFooterTrigger(prev, Date.now()));
    }, remainingMs + 20);

    return () => clearTimeout(timer);
  }, [adminTrigger.revealed, adminTrigger.windowStartMs]);

  if (pathname?.startsWith("/hero-preview") || pathname?.startsWith("/admin")) {
    return null;
  }

  const socialIcons: SocialLink[] = [
    {
      icon: <GlobeIcon className="h-4 w-4" />,
      href: "https://unihopefoundation.org",
      label: "Website",
    },
    {
      icon: <InstagramIcon className="h-4 w-4" />,
      href: "https://www.instagram.com/unihopefoundation.official",
      label: "Instagram",
    },
    {
      icon: <YoutubeIcon className="h-4 w-4" />,
      href: "https://www.youtube.com/@UNIHOPEFoundation",
      label: "YouTube",
    },
    {
      icon: <XIcon className="h-4 w-4" />,
      href: "https://x.com/unihopefdn",
      label: "X",
    },
    {
      icon: <FacebookIcon className="h-4 w-4" />,
      href: "https://www.facebook.com/share/19L4K3tHiY/?mibextid=wwXIfr",
      label: "Facebook",
    },
  ];

  return (
    <footer className={`w-full bg-[#072648] text-white ${className}`}>
      {/* Main Footer Content */}
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          {/* Column 1: Brand, Tagline & Socials */}
          <div className="flex flex-col space-y-6 lg:col-span-4">
            {/* Brand Logo */}
            <Link
              href="/"
              onClick={() =>
                setAdminTrigger((prev) => registerFooterLogoClick(prev, Date.now()))
              }
              className="group flex items-center gap-3 select-none"
            >
              <Image
                src="/UNIHOPE_LOGO.svg"
                alt="UNIHOPE Foundation"
                width={769}
                height={769}
                className="h-16 w-16 shrink-0 rounded-full bg-white object-contain p-1 shadow-sm ring-1 ring-white/20 transition-transform duration-200 group-hover:scale-105 sm:h-[4.5rem] sm:w-[4.5rem]"
              />
              <div className="flex flex-col leading-none">
                <span className="text-xl font-extrabold tracking-tight text-white">
                  {brandName}
                </span>
                <span className="mt-1 text-[11px] font-bold tracking-[0.2em] text-[#4ADE80]">
                  {subBrandName}
                </span>
              </div>
            </Link>

            {adminTrigger.revealed && (
              <Link
                href="/admin"
                className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-blue-100/80 transition hover:border-white/30 hover:bg-white/10 hover:text-white"
              >
                <Lock className="h-3 w-3" />
                <span>Admin Sign In</span>
              </Link>
            )}

            {/* Tagline */}
            <p className="max-w-sm text-xs sm:text-sm leading-relaxed text-blue-100/80">
              {tagline}
            </p>

            {/* Social Icons (Desktop) */}
            <div className="hidden sm:flex items-center gap-3 pt-1">
              {socialIcons.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 text-white/90 transition-all duration-200 hover:border-white hover:bg-white/10 hover:text-white hover:scale-105"
                >
                  {social.icon}
                </a>
              ))}
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div className="lg:col-span-3 lg:pl-4">
            <h3 className="text-xs font-bold tracking-widest uppercase text-white">
              Quick Links
            </h3>
            <ul className="mt-6 space-y-3">
              {quickLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-xs sm:text-sm text-blue-100/75 transition-colors duration-200 hover:text-white hover:underline underline-offset-4"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Legal */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-bold tracking-widest uppercase text-white">
              Legal
            </h3>
            <ul className="mt-6 space-y-3">
              {legalLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-sm text-blue-100/75 transition-colors duration-200 hover:text-white hover:underline underline-offset-4"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Registered Office & Contact */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-bold tracking-widest uppercase text-white">
              {officeTitle}
            </h3>
            <div className="mt-6 space-y-3.5 text-xs sm:text-sm leading-relaxed text-blue-100/75">
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-[#4ADE80] shrink-0 mt-0.5" />
                <div>
                  {addressLines.map((line, index) => (
                    <p key={index}>{line}</p>
                  ))}
                </div>
              </div>

              {phone && (
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 text-[#4ADE80] shrink-0" />
                  <a
                    href={`tel:${phone.replace(/\s+/g, "")}`}
                    className="transition hover:text-white"
                  >
                    {phone}
                  </a>
                </div>
              )}

              {email && (
                <div className="flex items-center gap-3">
                  <Mail className="h-4 w-4 text-[#4ADE80] shrink-0" />
                  <a
                    href={`mailto:${email}`}
                    className="transition hover:text-white break-all"
                  >
                    {email}
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Social Icons */}
        <div className="flex sm:hidden items-center justify-center gap-3 pt-8 border-t border-white/10 mt-8">
          {socialIcons.map((social) => (
            <a
              key={social.label}
              href={social.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={social.label}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 text-white/90 transition hover:border-white hover:bg-white/10 hover:text-white"
            >
              {social.icon}
            </a>
          ))}
        </div>
      </div>

      {/* Bottom Sub-Footer Bar */}
      <div className="w-full bg-[#041527] border-t border-white/5 py-5">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-center sm:flex-row sm:text-left sm:px-6 lg:px-8">
          <p className="text-xs text-blue-200/60 font-normal">
            {registrationText}
          </p>
          <p className="text-xs text-blue-200/60 font-normal">
            © {copyrightYear} {brandName} Foundation. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
