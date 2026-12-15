"use client";

import { useRef, type MouseEvent } from "react";

/**
 * Pure-CSS phone mockup of the MeghDrive home screen:
 * greeting + avatar, search pill, navy connect card, library grid,
 * floating pill bottom nav. Tilts gently toward the mouse (parallax),
 * with floating file chips around it. All original artwork.
 */
export default function PhoneMockup() {
  const wrapRef = useRef<HTMLDivElement>(null);

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = wrapRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty("--tilt-x", `${(-y * 7).toFixed(2)}deg`);
    el.style.setProperty("--tilt-y", `${(x * 9).toFixed(2)}deg`);
    el.style.setProperty("--shift-x", `${(x * 14).toFixed(1)}px`);
    el.style.setProperty("--shift-y", `${(y * 14).toFixed(1)}px`);
  };

  const onLeave = () => {
    const el = wrapRef.current;
    if (!el) return;
    el.style.setProperty("--tilt-x", "0deg");
    el.style.setProperty("--tilt-y", "0deg");
    el.style.setProperty("--shift-x", "0px");
    el.style.setProperty("--shift-y", "0px");
  };

  return (
    <div
      ref={wrapRef}
      className="phone-stage"
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      aria-hidden="true"
    >
      <div className="phone-glow" />
      <div className="chip chip-photo">IMG_2041.jpg · backed up</div>
      <div className="chip chip-share">Quick Share link copied</div>
      <div className="chip chip-vault">Vault locked</div>

      <div className="phone">
        <div className="phone-notch" />
        <div className="phone-screen">
          <div className="phone-topbar">
            <div>
              <p className="phone-hello">Hello,</p>
              <p className="phone-name">Asad</p>
            </div>
            <div className="phone-avatar">A</div>
          </div>

          <div className="phone-search">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            Search files, photos, documents
          </div>

          <div className="phone-connect">
            <div className="phone-connect-icon">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="#fff">
                <path d="M21.9 4.4 2.7 11.8c-.9.35-.87 1.65.05 1.97l4.7 1.47 1.82 5.6c.24.74 1.22 1 1.83.48l2.62-2.24 4.53 3.34c.72.53 1.76.13 1.95-.74l2.66-15.4c.15-.86-.66-1.55-1.46-1.36Z" />
              </svg>
              <span className="phone-dot" />
            </div>
            <div>
              <p className="phone-connect-title">Telegram connected</p>
              <p className="phone-connect-sub">Your cloud folders are in sync</p>
            </div>
          </div>

          <div className="phone-vault">
            <span>Private Vault</span>
            <span className="phone-vault-state">Locked</span>
          </div>

          <p className="phone-section">Library</p>
          <div className="phone-grid">
            <div className="phone-tile tile-teal">Photos</div>
            <div className="phone-tile tile-navy">Music</div>
            <div className="phone-tile tile-soft">People</div>
            <div className="phone-tile tile-mist">Starred</div>
          </div>

          <div className="phone-storage">
            <div className="phone-storage-row">
              <span>Phone storage</span>
              <span>17.4 GB backed up</span>
            </div>
            <div className="phone-bar">
              <div className="phone-bar-fill" />
            </div>
          </div>

          <div className="phone-nav">
            <span className="phone-nav-active">Home</span>
            <span>Files</span>
            <span className="phone-nav-cloud">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="#fff">
                <path d="M21.9 4.4 2.7 11.8c-.9.35-.87 1.65.05 1.97l4.7 1.47 1.82 5.6c.24.74 1.22 1 1.83.48l2.62-2.24 4.53 3.34c.72.53 1.76.13 1.95-.74l2.66-15.4c.15-.86-.66-1.55-1.46-1.36Z" />
              </svg>
            </span>
            <span>Search</span>
            <span>Tools</span>
          </div>
        </div>
      </div>
    </div>
  );
}
