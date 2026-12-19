"use client";

import { useEffect, useState } from "react";
import { site } from "@/lib/site";
import Logo from "./Logo";

const links = [
  { href: "/cloud", label: "Cloud preview" },
  { href: "#features", label: "Features" },
  { href: "#how", label: "How it works" },
  { href: "#share", label: "Quick Share" },
  { href: "#download", label: "Download" },
  { href: "#faq", label: "FAQ" },
];

/** Sticky glass navbar; gains a shadow once the page scrolls. */
export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`navbar ${scrolled ? "navbar-scrolled" : ""}`}>
      <div className="container navbar-inner">
        <a href="#top" className="brand" aria-label="MeghDrive home">
          <Logo size={34} />
          <span className="brand-name">
            Megh<span>Drive</span>
          </span>
        </a>

        <nav className={`nav-links ${open ? "nav-open" : ""}`} aria-label="Main">
          {links.map((link) => (
            <a key={link.href} href={link.href} onClick={() => setOpen(false)}>
              {link.label}
            </a>
          ))}
          <a className="btn btn-primary btn-small nav-cta" href={site.apkUrl}>
            Download APK
          </a>
        </nav>

        <button
          className="nav-toggle"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>
    </header>
  );
}
