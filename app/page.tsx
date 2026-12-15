import type { ReactNode } from "react";
import Navbar from "@/components/Navbar";
import PhoneMockup from "@/components/PhoneMockup";
import Reveal from "@/components/Reveal";
import Counter from "@/components/Counter";
import Faq, { type FaqItem } from "@/components/Faq";
import Logo from "@/components/Logo";
import { site } from "@/lib/site";

/* ---------- small inline SVG icons (original, stroke style) ---------- */
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="27"
      height="27"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const features: { title: string; text: string; icon: ReactNode }[] = [
  {
    title: "Cloud folders on Telegram",
    text: "Every folder you create lives in your own Telegram account as a private space. Your files stay under your login, not on someone else's server.",
    icon: (
      <Icon>
        <path d="M17.5 19h-9a4.5 4.5 0 1 1 .6-8.96A6 6 0 0 1 20.6 12 3.8 3.8 0 0 1 17.5 19Z" />
      </Icon>
    ),
  },
  {
    title: "Automatic camera backup",
    text: "New photos and videos upload by themselves on Wi-Fi. Pick which device folders to watch, and get a heads-up when a new folder appears.",
    icon: (
      <Icon>
        <path d="M4 8h3l2-2.5h6L17 8h3v11H4Z" />
        <circle cx="12" cy="13" r="3.4" />
      </Icon>
    ),
  },
  {
    title: "Quick Share links",
    text: "Share one file or a whole folder with a browser link. Set an expiry time, add a password, and decide if receivers may upload back to you.",
    icon: (
      <Icon>
        <path d="M10 14a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 1 0-7.1-7.1L11 5.9" />
        <path d="M14 10a5 5 0 0 0-7.1 0L4.5 12.4a5 5 0 1 0 7.1 7.1L13 18.1" />
      </Icon>
    ),
  },
  {
    title: "Private Vault",
    text: "Hide sensitive files behind a PIN. Vault files disappear from the gallery and file lists until you unlock them inside MeghDrive.",
    icon: (
      <Icon>
        <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
        <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
        <circle cx="12" cy="15.2" r="1.6" />
      </Icon>
    ),
  },
  {
    title: "AI Search, Bangla + English",
    text: "Search the way you speak: \"goto mas er beach er photo\" or \"last week er video\". Tags and text inside images are indexed on your phone.",
    icon: (
      <Icon>
        <circle cx="11" cy="11" r="7" />
        <path d="m20.5 20.5-4-4" />
        <path d="M11 8.2l.9 1.9 1.9.9-1.9.9L11 13.8l-.9-1.9-1.9-.9 1.9-.9Z" />
      </Icon>
    ),
  },
  {
    title: "Memories, on this day",
    text: "MeghDrive quietly resurfaces photos from this same day in earlier years, so old moments come back without you digging for them.",
    icon: (
      <Icon>
        <rect x="3.5" y="5" width="17" height="16" rx="3" />
        <path d="M3.5 10h17M8 3v4M16 3v4" />
        <path d="M12 18.2s-2.6-1.6-2.6-3.3c0-1 .8-1.7 1.7-1.7.4 0 .8.2.9.5.1-.3.5-.5.9-.5.9 0 1.7.7 1.7 1.7 0 1.7-2.6 3.3-2.6 3.3Z" />
      </Icon>
    ),
  },
  {
    title: "Storage analyzer",
    text: "See exactly what is eating your phone storage, which backed-up photos are safe to clear, and free up space with confidence.",
    icon: (
      <Icon>
        <path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5" />
        <path d="M12 3.5V12h8.5A8.5 8.5 0 0 0 12 3.5Z" />
      </Icon>
    ),
  },
  {
    title: "Bring files from anywhere",
    text: "Import from Google Drive, OneDrive or Dropbox straight into your MeghDrive cloud. It copies, never deletes your originals.",
    icon: (
      <Icon>
        <path d="M12 4v10m0 0 4-4m-4 4-4-4" />
        <path d="M4 17v1.5A2.5 2.5 0 0 0 6.5 21h11A2.5 2.5 0 0 0 20 18.5V17" />
      </Icon>
    ),
  },
];

const faqs: FaqItem[] = [
  {
    question: "Is MeghDrive really free?",
    answer:
      "Yes. MeghDrive uses your own Telegram account as the storage, so there is no monthly storage bill from us. Telegram's normal limits apply: files up to 2 GB each, or 4 GB if you have Telegram Premium.",
  },
  {
    question: "Where do my files actually go?",
    answer:
      "Into private spaces inside your own Telegram account that only you can see. MeghDrive does not keep a copy of your files on its own servers. If you delete the app, your files are still in your Telegram account.",
  },
  {
    question: "Do I need a Telegram account?",
    answer:
      "Yes. You sign in with your phone number and the one-time code Telegram sends you. MeghDrive never sees or stores your Telegram password; if you use two-step verification, Telegram asks for it during sign-in.",
  },
  {
    question: "Why does Android warn me when installing?",
    answer:
      "Because MeghDrive is currently distributed as a direct APK download instead of through the Play Store, Android shows its standard \"unknown app\" warning. This is normal for direct downloads. Only download the APK from this website or the official GitHub releases page.",
  },
  {
    question: "Can people open my Quick Share link without the app?",
    answer:
      "Yes. Quick Share links open in any browser. You control each link: expiry time, optional password, view-only or upload permission, and you can delete a share at any moment from My Shares.",
  },
  {
    question: "Is MeghDrive made by Telegram?",
    answer:
      "No. MeghDrive is an independent app built by a solo developer. It connects to Telegram through Telegram's official API, but it is not made, endorsed or supported by Telegram.",
  },
];

const marqueeItems = [
  "Telegram cloud folders",
  "Auto camera backup",
  "Quick Share links",
  "Private Vault",
  "AI Search in Bangla + English",
  "Memories on this day",
  "Storage analyzer",
  "Import from Drive, OneDrive, Dropbox",
];

export default function Home() {
  return (
    <div id="top">
      <Navbar />

      {/* ---------- hero ---------- */}
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="eyebrow rise rise-1">Free Android app · No storage bill</span>
            <h1 className="rise rise-2">
              Your files, in your <span className="accent">own cloud.</span>
            </h1>
            <p className="hero-sub rise rise-3">
              MeghDrive turns the Telegram account you already have into a calm,
              organized cloud drive — folders, automatic photo backup, private
              vault and shareable links, without paying for another storage plan.
            </p>
            <div className="hero-cta rise rise-4">
              <a className="btn btn-primary" href={site.apkUrl}>
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 4v11m0 0 4.5-4.5M12 15 7.5 10.5" />
                  <path d="M4 19.5h16" />
                </svg>
                Download APK
              </a>
              <a className="btn btn-ghost" href={site.githubUrl} target="_blank" rel="noreferrer">
                View on GitHub
              </a>
            </div>
            <p className="hero-note rise rise-5">
              <span className="dot" />
              Version {site.versionName} · {site.minAndroid} · Free forever
            </p>
          </div>

          <div className="rise rise-3">
            <PhoneMockup />
          </div>
        </div>
      </section>

      {/* ---------- marquee ---------- */}
      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {[...marqueeItems, ...marqueeItems].map((item, i) => (
            <span key={i}>{item}</span>
          ))}
        </div>
      </div>

      {/* ---------- stats ---------- */}
      <section className="stats">
        <div className="container stats-grid">
          <Reveal>
            <div className="stat-card">
              <div className="stat-value">
                <Counter value={2} suffix=" GB" />
              </div>
              <p className="stat-label">per file, free Telegram account (4 GB with Premium)</p>
            </div>
          </Reveal>
          <Reveal delay={90}>
            <div className="stat-card">
              <div className="stat-value">
                <Counter value={0} />
              </div>
              <p className="stat-label">copies of your files kept on our servers</p>
            </div>
          </Reveal>
          <Reveal delay={180}>
            <div className="stat-card">
              <div className="stat-value">
                <Counter value={100} suffix="%" />
              </div>
              <p className="stat-label">your own Telegram account, your control</p>
            </div>
          </Reveal>
          <Reveal delay={270}>
            <div className="stat-card">
              <div className="stat-value">Free</div>
              <p className="stat-label">no subscription, no storage plan to buy</p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------- features ---------- */}
      <section id="features">
        <div className="container">
          <Reveal>
            <div className="section-head">
              <span className="eyebrow">Features</span>
              <h2>One app for your phone files and your cloud</h2>
              <p>
                Browse local files, gallery, music, people and starred items in
                one place — then send anything to your cloud folders in a tap.
              </p>
            </div>
          </Reveal>
          <div className="features-grid">
            {features.map((feature, i) => (
              <Reveal key={feature.title} delay={(i % 4) * 90}>
                <article className="feature-card">
                  <div className="feature-icon">{feature.icon}</div>
                  <h3>{feature.title}</h3>
                  <p>{feature.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- how it works ---------- */}
      <section id="how" className="how">
        <div className="container">
          <Reveal>
            <div className="section-head">
              <span className="eyebrow">How it works</span>
              <h2>Set up in about a minute</h2>
              <p>No new account to create. If you have Telegram, you already have the storage.</p>
            </div>
          </Reveal>
          <div className="steps">
            <Reveal>
              <div className="step-card">
                <div className="step-number">1</div>
                <h3>Sign in with Telegram</h3>
                <p>
                  Enter your phone number and the one-time code Telegram sends
                  you. That is the whole login — no extra password for MeghDrive.
                </p>
              </div>
            </Reveal>
            <Reveal delay={110}>
              <div className="step-card">
                <div className="step-number">2</div>
                <h3>Create cloud folders</h3>
                <p>
                  Make folders like Photos, Documents or Work, each with its own
                  color. Every folder is a private space in your Telegram account.
                </p>
              </div>
            </Reveal>
            <Reveal delay={220}>
              <div className="step-card">
                <div className="step-number">3</div>
                <h3>Upload and back up</h3>
                <p>
                  Upload files manually, or turn on camera backup and let new
                  photos and videos save themselves while you are on Wi-Fi.
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ---------- quick share ---------- */}
      <section id="share">
        <div className="container">
          <Reveal>
            <div className="share-band">
              <div className="share-grid">
                <div>
                  <span className="eyebrow">Quick Share</span>
                  <h2>Share a link, not your whole drive</h2>
                  <p>
                    Pick files or a folder, get a clean browser link. Anyone can
                    open it — no app, no account. You stay in control of every link.
                  </p>
                  <ul className="share-points">
                    {[
                      "Expiry time you choose, from an hour to never",
                      "Optional password before anyone can open it",
                      "View only, or let people upload files back to you",
                      "Delete any share instantly from My Shares",
                    ].map((point) => (
                      <li key={point}>
                        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="m4.5 12.5 5 5 10-11" />
                        </svg>
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="share-card" aria-hidden="true">
                  <h3>Eid trip photos</h3>
                  <p className="share-file">48 photos · 312 MB · shared by you</p>
                  <div className="share-link">
                    <span>meghdrive share link</span>
                    <span>Copy</span>
                  </div>
                  <div className="share-meta">
                    <span>Expires in 7 days</span>
                    <span>Password on</span>
                    <span>Can upload</span>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------- download ---------- */}
      <section id="download">
        <div className="container">
          <Reveal>
            <div className="section-head">
              <span className="eyebrow">Download</span>
              <h2>Get MeghDrive for Android</h2>
              <p>Direct APK download. The app checks this website for updates and notifies you when a new version is ready.</p>
            </div>
          </Reveal>
          <div className="download-grid">
            <Reveal>
              <div className="download-card">
                <Logo size={52} />
                <h3>MeghDrive for Android</h3>
                <div className="download-meta">
                  <span>Version: <b>{site.versionName}</b> {/* TODO: keep in sync with lib/site.ts */}</span>
                  <span>Size: <b>{site.apkSize}</b> {/* TODO: fill real APK size in lib/site.ts */}</span>
                  <span>Requires: <b>{site.minAndroid}</b></span>
                  <span>Price: <b>Free</b></span>
                </div>
                <a className="btn btn-primary" href={site.apkUrl}>
                  Download APK
                </a>
              </div>
            </Reveal>
            <Reveal delay={120}>
              <div className="install-card">
                <h3>How to install</h3>
                <ol className="install-steps">
                  <li>Tap Download APK and wait for the file to finish.</li>
                  <li>Open the downloaded file from your notifications or Downloads folder.</li>
                  <li>If Android asks, allow installs from your browser for this one time.</li>
                  <li>Tap Install, open MeghDrive, and sign in with Telegram.</li>
                </ol>
                <div className="honest-note">
                  <b>Honest note:</b> because MeghDrive is not on the Play Store yet,
                  Android will show an &quot;unknown app&quot; / &quot;install anyway&quot;
                  warning. That is Android being careful with direct downloads, and it
                  cannot be removed outside the Play Store. Only install APKs from this
                  website or the official GitHub releases.
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ---------- honest limits ---------- */}
      <section className="limits">
        <div className="container">
          <Reveal>
            <div className="section-head">
              <span className="eyebrow">Honest limits</span>
              <h2>What MeghDrive cannot do</h2>
              <p>We would rather tell you now than surprise you later.</p>
            </div>
          </Reveal>
          <div className="limits-grid">
            <Reveal>
              <div className="limit-card">
                <h3>Telegram sets the file size</h3>
                <p>
                  A single file can be up to 2 GB on a free Telegram account, or
                  4 GB with Telegram Premium. Bigger files need to be split first.
                </p>
              </div>
            </Reveal>
            <Reveal delay={110}>
              <div className="limit-card">
                <h3>Speed depends on Telegram</h3>
                <p>
                  Uploads and downloads travel through Telegram&apos;s network, so
                  speed depends on your connection and Telegram&apos;s servers —
                  not on a MeghDrive server.
                </p>
              </div>
            </Reveal>
            <Reveal delay={220}>
              <div className="limit-card">
                <h3>Your account is the key</h3>
                <p>
                  Your files live in your Telegram account. Keep two-step
                  verification on and never share your login code with anyone,
                  including anyone claiming to be MeghDrive support.
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ---------- faq ---------- */}
      <section id="faq">
        <div className="container">
          <Reveal>
            <div className="section-head">
              <span className="eyebrow">FAQ</span>
              <h2>Questions, answered plainly</h2>
            </div>
          </Reveal>
          <Reveal delay={100}>
            <Faq items={faqs} />
          </Reveal>
        </div>
      </section>

      {/* ---------- changelog ---------- */}
      <section style={{ paddingTop: 0 }}>
        <div className="container">
          <Reveal>
            <div className="changelog-card">
              <span className="version-pill">v{site.versionName}</span>
              <h3>Latest release</h3>
              <p>{site.changelog}</p>
              <p style={{ marginTop: 12 }}>
                Older versions and full release notes live on{" "}
                <a href={`${site.githubUrl}/releases`} target="_blank" rel="noreferrer" style={{ color: "var(--teal)", fontWeight: 700 }}>
                  GitHub Releases
                </a>
                .
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------- final cta ---------- */}
      <section style={{ paddingTop: 0, paddingBottom: 0 }}>
        <div className="container">
          <Reveal>
            <div className="final-cta">
              <span className="cloud-deco cloud-deco-a" aria-hidden="true" />
              <span className="cloud-deco cloud-deco-b" aria-hidden="true" />
              <h2>Your cloud is already in your pocket</h2>
              <p>
                Download MeghDrive, sign in with Telegram, and your first cloud
                folder is a minute away.
              </p>
              <a className="btn btn-light" href={site.apkUrl}>
                Download MeghDrive free
              </a>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------- footer ---------- */}
      <footer>
        <div className="container">
          <div className="footer-grid">
            <div>
              <a href="#top" className="brand">
                <Logo size={34} />
                <span className="brand-name">
                  Megh<span>Drive</span>
                </span>
              </a>
              <p>{site.tagline} A free Android file manager and cloud drive built on your own Telegram account.</p>
            </div>
            <div>
              <h4>Explore</h4>
              <ul>
                <li><a href="#features">Features</a></li>
                <li><a href="#how">How it works</a></li>
                <li><a href="#share">Quick Share</a></li>
                <li><a href="#download">Download</a></li>
                <li><a href="#faq">FAQ</a></li>
              </ul>
            </div>
            <div>
              <h4>Project</h4>
              <ul>
                <li><a href={site.githubUrl} target="_blank" rel="noreferrer">GitHub</a></li>
                <li><a href={`${site.githubUrl}/releases`} target="_blank" rel="noreferrer">Releases</a></li>
                <li><a href="/version.json">version.json</a></li>
              </ul>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} MeghDrive. Built with care in Bangladesh.</span>
            <span>Independent app. Not made by or affiliated with Telegram.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
