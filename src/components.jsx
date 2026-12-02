import { useState, useRef, useEffect } from "react";
import { useContent } from "./App.jsx";
export const links = [
  ["About us", "/about"],
  ["Life at the home", "/life-at-the-home"],
  ["Events", "/events"],
  ["Documents", "/documents"],
  ["Contact", "/contact"],
];
export function Picture({
  id,
  alt,
  className = "",
  priority = false,
  contain = false,
}) {
  const { media, privateView } = useContent(),
    m = media?.find((m) => m.id === id);
  if (!id || (!m && !privateView)) return null;
  const variants = m?.variants || [];
  return (
    <img
      className={(contain ? "contain " : "") + className}
      src={"/media/" + id + (variants.length ? "?w=900" : "")}
      srcSet={
        variants.length
          ? variants.map((w) => `/media/${id}?w=${w} ${w}w`).join(", ")
          : undefined
      }
      sizes="(max-width: 680px) 100vw, (max-width: 1050px) 80vw, 650px"
      width={m?.width || 900}
      height={m?.height || 650}
      alt={alt || m?.alt || ""}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
    />
  );
}
export const formatPhone = (p) =>
  String(p).replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");
export function Brand() {
  const { settings: s } = useContent();
  return (
    <a className="brand" href="/" aria-label="Amma Seva Sadanam home">
      <Picture id="logo" contain priority />
      <span>
        {s.name}
        <small>A home. A community. A little hope.</small>
      </span>
    </a>
  );
}
export function Header({ path }) {
  const { settings: s } = useContent();
  const [open, setOpen] = useState(false),
    menu = useRef(),
    button = useRef();
  useEffect(() => {
    if (open) menu.current?.querySelector("a")?.focus();
    const key = (e) => {
      if (e.key === "Escape" && open) {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open]);
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="topbar">
        <div className="container">
          <span>
            Aswaraopeta, Telangana <b>/</b> A home for older adults
          </span>
          <a href={"tel:" + s.phone}>{formatPhone(s.phone)}</a>
        </div>
      </div>
      <header className="header">
        <div className="container header-inner">
          <Brand />
          <nav className="desktop-nav" aria-label="Main navigation">
            {links.map(([n, p]) => (
              <a
                key={p}
                href={p}
                aria-current={path === p ? "page" : undefined}
              >
                {n}
              </a>
            ))}
          </nav>
          <a className="button header-donate" href="/donate">
            Donate
          </a>
          <button
            className="menu-button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            ref={button}
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
        {open && (
          <nav
            className="mobile-nav container"
            id="mobile-navigation"
            aria-label="Mobile navigation"
            ref={menu}
          >
            {[["Home", "/"], ...links].map(([n, p]) => (
              <a
                key={p}
                href={p}
                aria-current={path === p ? "page" : undefined}
              >
                {n}
              </a>
            ))}
            <div className="menu-contact">
              <small>Call the home</small>
              <a href={"tel:" + s.phone}>{formatPhone(s.phone)}</a>
              <a href={"mailto:" + s.email}>{s.email}</a>
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
export function Footer() {
  const { settings: s } = useContent();
  return (
    <footer className="footer">
      <div className="container">
        <h2>A home held up by community.</h2>
        <div className="footer-grid">
          <div>
            <h3>{s.name}</h3>
            <p>{s.address}</p>
          </div>
          <div>
            <h4>Stay connected</h4>
            <nav aria-label="Footer navigation">
              {links.map(([n, p]) => (
                <a href={p} key={p}>
                  {n}
                </a>
              ))}
            </nav>
          </div>
          <div>
            <h4>Call the home</h4>
            <a href={"tel:" + s.phone}>{formatPhone(s.phone)}</a>
            <a href={"mailto:" + s.email}>{s.email}</a>
            <div className="socials">
              <a href={s.facebook} target="_blank" rel="noreferrer">
                Facebook ↗
              </a>
              <a href={s.youtube} target="_blank" rel="noreferrer">
                YouTube ↗
              </a>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Amma Seva Sadanam</span>
          <a href="/privacy">Privacy</a>
        </div>
      </div>
    </footer>
  );
}
export function SupportBand() {
  return (
    <section className="support">
      <div className="container support-inner">
        <div>
          <span className="eyebrow">A LITTLE TIME. A LITTLE CARE.</span>
          <h2>
            Make a difference,
            <br />
            <em>in your own way.</em>
          </h2>
          <p>Every act of care helps a community feel more like home.</p>
        </div>
        <div className="actions">
          <a className="button" href="/donate">
            Support the home
          </a>
          <a className="button outline" href="/contact">
            Volunteer with us
          </a>
        </div>
      </div>
    </section>
  );
}
export function Prose({ text }) {
  return (
    <>
      {String(text || "")
        .split(/\n\s*\n/)
        .filter(Boolean)
        .map((t, i) => (
          <p key={i}>{t}</p>
        ))}
    </>
  );
}
export function Intro({ eyebrow, title, subtitle, children }) {
  return (
    <div className="page-intro">
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h1>{title}</h1>
      {subtitle && <p className="intro-copy">{subtitle}</p>}
      {children}
    </div>
  );
}
export function EventCard({ event: e }) {
  return (
    <article className="event-card">
      <a href={"/events/" + e.slug} className="event-image">
        <Picture id={e.cover} />
      </a>
      <span className="eyebrow">{e.category || "From the archive"}</span>
      <h3>
        <a href={"/events/" + e.slug}>{e.title}</a>
      </h3>
      {e.date && (
        <time dateTime={e.date}>
          {new Intl.DateTimeFormat("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }).format(new Date(e.date))}
        </time>
      )}
      <a className="text-link" href={"/events/" + e.slug}>
        Read the story →
      </a>
    </article>
  );
}
export function Gallery({ ids = [] }) {
  const [current, setCurrent] = useState(-1),
    dialog = useRef(),
    last = useRef();
  const { media } = useContent();
  const available = ids.filter((id) => media.some((m) => m.id === id));
  useEffect(() => {
    if (current >= 0 && !dialog.current?.open) dialog.current?.showModal();
  }, [current]);
  function close() {
    dialog.current?.close();
    setCurrent(-1);
    last.current?.focus();
  }
  return (
    <>
      <div className="gallery">
        {available.map((id, i) => (
          <button
            key={id}
            onClick={(e) => {
              last.current = e.currentTarget;
              setCurrent(i);
            }}
            aria-label={"Open photo " + (i + 1) + " of " + available.length}
          >
            <Picture id={id} />
          </button>
        ))}
      </div>
      <dialog
        ref={dialog}
        className="lightbox"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight")
            setCurrent((current + 1) % available.length);
          if (e.key === "ArrowLeft")
            setCurrent((current + available.length - 1) % available.length);
        }}
        aria-label="Photo viewer"
      >
        <div className="lightbox-top">
          <span>
            {current + 1} / {available.length}
          </span>
          <button onClick={close}>Close</button>
        </div>
        {current >= 0 && <Picture id={available[current]} />}
        <div className="lightbox-controls">
          <button
            onClick={() =>
              setCurrent((current + available.length - 1) % available.length)
            }
          >
            ← Previous
          </button>
          <p>{media.find((m) => m.id === available[current])?.alt}</p>
          <button onClick={() => setCurrent((current + 1) % available.length)}>
            Next →
          </button>
        </div>
      </dialog>
    </>
  );
}
export function Video({ event: e }) {
  const [play, setPlay] = useState(false),
    id = e.video?.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]{11})/)?.[1];
  return (
    <section className="event-video">
      <h2>Watch the recording</h2>
      {id ? (
        play ? (
          <iframe
            src={"https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1"}
            title={e.title + " video"}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button className="video-poster" onClick={() => setPlay(true)}>
            <Picture id={e.cover} />
            <span>Play video</span>
          </button>
        )
      ) : e.video?.startsWith("/media/") ? (
        <video controls preload="metadata" src={e.video} />
      ) : null}
      <a href={e.video} target="_blank" rel="noreferrer" className="text-link">
        Open original video ↗
      </a>
      {e.transcript && (
        <details>
          <summary>Read the transcript</summary>
          <Prose text={e.transcript} />
        </details>
      )}
    </section>
  );
}
export function Copy({ value }) {
  const [copied, set] = useState(false);
  return (
    <button
      className="copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          set(true);
          setTimeout(() => set(false), 2200);
        } catch {
          set(false);
        }
      }}
      aria-label={"Copy " + value}
    >
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}
export function NotFound() {
  return (
    <section className="container section empty">
      <span className="eyebrow">PAGE NOT FOUND</span>
      <h1>Let’s get you back home.</h1>
      <p>This page may have moved or is no longer available.</p>
      <div className="actions">
        <a className="button" href="/">
          Back to home
        </a>
        <a className="button outline" href="/contact">
          Contact us
        </a>
      </div>
    </section>
  );
}
