import { useContent } from "./App.jsx";
import {
  Header,
  Footer,
  Picture,
  Intro,
  Prose,
  SupportBand,
  EventCard,
  Gallery,
  Video,
  Copy,
  NotFound,
  formatPhone,
} from "./components.jsx";
function Home() {
  const d = useContent(),
    p = d.pages.find((p) => p.id === "home");
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">{p.eyebrow}</span>
            <h1>
              {p.title === "Help make every day a little kinder." ? (
                <>
                  <span className="desktop-copy">
                    Help make every day<em>a little kinder.</em>
                  </span>
                  <span className="mobile-copy">
                    Help make
                    <br />
                    every day a<br />
                    <em>little kinder.</em>
                  </span>
                </>
              ) : (
                p.title
              )}
            </h1>
            <p>
              <span className="desktop-copy">{p.subtitle}</span>
              <span className="mobile-copy">
                {p.mobileSubtitle || p.subtitle}
              </span>
            </p>
            <div className="actions">
              <a className="button" href="/donate">
                Support the home
              </a>
              <a className="button outline" href="/about">
                Discover our story
              </a>
            </div>
            <div className="hero-meta">{p.body}</div>
          </div>
          <figure className="hero-figure">
            <Picture id={p.cover} priority />
            <figcaption>Small moments. Shared together.</figcaption>
          </figure>
        </div>
      </section>
      <div className="trust-band">
        <div className="container">
          <p>A home sustained by a caring community.</p>
          <a href="/about#people">Meet the people behind it →</a>
        </div>
      </div>
      <section className="section container care">
        <span className="eyebrow">EVERYDAY SUPPORT</span>
        <h2>The things that make a place a home.</h2>
        <div className="care-grid">
          {[
            [
              "A place to stay",
              "Shelter and a welcoming community for older adults.",
            ],
            [
              "Daily meals",
              "Food and everyday essentials supported by the community.",
            ],
            [
              "Care and connection",
              "Shared activities, companionship and visits from supporters.",
            ],
          ].map(([t, s]) => (
            <div key={t}>
              <h3>{t}</h3>
              <p>{s}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="section container stories">
        <div className="section-heading">
          <div>
            <span className="eyebrow">LIFE, SHARED</span>
            <h2>Moments from our community</h2>
          </div>
          <a className="text-link" href="/events">
            View all events →
          </a>
        </div>
        <div className="event-grid">
          {d.events
            .filter((e) => e.id !== "first-anniversary")
            .slice(0, 3)
            .map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
        </div>
      </section>
      <section className="transparency container">
        <div>
          <span className="eyebrow">OPEN & ACCOUNTABLE</span>
          <h2>Our work, on the record.</h2>
          <p>
            Read the organization’s public documents and reports, or ask the
            team for a more recent copy.
          </p>
        </div>
        <a className="button outline" href="/documents">
          View our documents →
        </a>
      </section>
      <SupportBand />
    </>
  );
}
function About() {
  const d = useContent(),
    p = d.pages.find((p) => p.id === "about");
  return (
    <>
      <section className="section container split about-split">
        <div>
          <span className="eyebrow">OUR STORY</span>
          <h1>
            {p.title === "Rooted in care. Led by women." ? (
              <>
                Rooted in care.
                <br />
                <em>Led by women.</em>
              </>
            ) : (
              p.title
            )}
          </h1>
          <p className="intro-copy">{p.subtitle}</p>
          <Prose text={p.body} />
          <a className="button outline" href="/life-at-the-home">
            Life at the home
          </a>
        </div>
        <div>
          <Picture id={p.cover} priority className="about-photo" />
          <a className="document-callout" href="/documents">
            <span className="eyebrow">TRANSPARENCY</span>
            <h3>Our public documents →</h3>
          </a>
        </div>
      </section>
      <section className="section container leadership" id="people">
        <span className="eyebrow">THE PEOPLE BEHIND THE HOME</span>
        <h2>Guided by a commitment to care.</h2>
        <div className="people-grid">
          {d.people
            .filter((p) => p.category !== "Resident")
            .map((p) => (
              <article key={p.id}>
                {p.cover && <Picture id={p.cover} />}
                <h3>{p.title}</h3>
                <span>{p.role || p.category}</span>
                {p.body && <Prose text={p.body} />}
              </article>
            ))}
        </div>
      </section>
      <SupportBand />
    </>
  );
}
function Life() {
  const d = useContent(),
    p = d.pages.find((p) => p.id === "life");
  return (
    <>
      <section className="container section">
        <Intro
          eyebrow="LIFE AT AMMA SEVA SADANAM"
          title={p.title}
          subtitle={p.subtitle}
        />
        <div className="life-main">
          <Picture id={p.cover} priority />
          <aside>
            <h2>For families</h2>
            <p>
              Looking for information about the home, a visit or care for an
              older family member? Please speak with the team.
            </p>
            <a className="button" href={"tel:" + d.settings.phone}>
              Call the home
            </a>
            <a className="text-link" href={"mailto:" + d.settings.email}>
              Or email the team →
            </a>
          </aside>
        </div>
        <div className="readable">
          <Prose text={p.body} />
        </div>
        <h2>Moments from everyday life</h2>
        <Gallery ids={p.gallery || []} />
        {d.people.some((p) => p.category === "Resident") && (
          <>
            <h2>People at the home</h2>
            <div className="people-grid">
              {d.people
                .filter((p) => p.category === "Resident")
                .map((p) => (
                  <article key={p.id}>
                    {p.cover && <Picture id={p.cover} />}
                    <h3>{p.title}</h3>
                    <Prose text={p.body} />
                  </article>
                ))}
            </div>
          </>
        )}
      </section>
      <SupportBand />
    </>
  );
}
function Events() {
  const d = useContent(),
    featured = d.events.find((e) => e.featured) || d.events[0];
  return (
    <section className="container section">
      <Intro eyebrow="AROUND THE HOME" title="Our community, in moments." />
      <a
        className="text-link external-update"
        href={d.settings.facebook}
        target="_blank"
        rel="noreferrer"
      >
        Updates on Facebook ↗
      </a>
      {featured ? (
        <>
          <article className="featured-event">
            <a href={"/events/" + featured.slug}>
              <Picture id={featured.cover} priority />
            </a>
            <div>
              <span className="eyebrow">
                {featured.date ? "FEATURED EVENT" : "FROM THE ARCHIVE"}
              </span>
              <h2>
                <a href={"/events/" + featured.slug}>{featured.title}</a>
              </h2>
              <p>{featured.subtitle}</p>
              <a className="text-link" href={"/events/" + featured.slug}>
                View the event →
              </a>
            </div>
          </article>
          <div className="event-grid">
            {d.events
              .filter((e) => e.id !== featured.id)
              .map((e) => (
                <EventCard key={e.id} event={e} />
              ))}
          </div>
        </>
      ) : (
        <div className="empty">
          <h2>More stories are on their way.</h2>
          <p>Follow the home on Facebook for updates, or contact the team.</p>
          <a href="/contact" className="button">
            Contact the home
          </a>
        </div>
      )}
    </section>
  );
}
function EventDetail({ slug }) {
  const e = useContent().events.find((e) => e.slug === slug);
  if (!e) return <NotFound />;
  return (
    <article className="container section event-detail">
      <a className="breadcrumb" href="/events">
        Events / {e.title}
      </a>
      <Intro
        eyebrow={e.category || "FROM THE ARCHIVE"}
        title={e.title}
        subtitle={e.subtitle}
      />
      {e.date && <time dateTime={e.date}>{e.date}</time>}
      {e.gallery?.length > 2 ? (
        <div className="event-photo-lead">
          <figure>
            <Picture id={e.cover} priority className="event-cover" />
            <figcaption>Shared moments at Amma Seva Sadanam.</figcaption>
          </figure>
          <aside>
            <Gallery ids={e.gallery.filter((id) => id !== e.cover).slice(-2)} />
            <a className="text-link" href="#event-photos">
              View all photos →
            </a>
          </aside>
        </div>
      ) : (
        <Picture id={e.cover} priority className="event-cover" />
      )}
      <div className="readable">
        <Prose text={e.body} />
      </div>
      {e.video && <Video event={e} />}
      <div id="event-photos">
        <Gallery ids={e.gallery} />
      </div>
      <a className="text-link" href="/events">
        ← Back to all events
      </a>
    </article>
  );
}
const size = (n) =>
  n >= 1e6 ? (n / 1e6).toFixed(2) + " MB" : Math.round(n / 1000) + " KB";
function Documents() {
  const d = useContent(),
    groups = [...new Set(d.documents.map((d) => d.category))];
  return (
    <section className="container section">
      <Intro
        eyebrow="PUBLIC RECORDS"
        title="Documents & reports"
        subtitle="Explore records from Amma Seva Sadanam. For a more recent copy or help with a document, contact the team."
      />
      <div className="documents-layout">
        <div>
          {groups.map((g) => (
            <section className="document-group" key={g}>
              <h2>{g}</h2>
              {d.documents
                .filter((d) => d.category === g)
                .map((doc) => (
                  <article className="document-row" key={doc.id}>
                    <span className="pdf-label">PDF</span>
                    <div>
                      <h3>{doc.title}</h3>
                      <small>
                        {doc.pages ? doc.pages + " pages / " : ""}
                        {size(doc.bytes || 0)}
                      </small>
                      {doc.body && <p>{doc.body}</p>}
                    </div>
                    <a href={doc.url} target="_blank" rel="noreferrer">
                      Open PDF ↗
                    </a>
                    <a className="download" href={doc.url + "?download"}>
                      Download
                    </a>
                  </article>
                ))}
            </section>
          ))}
          {!groups.length && (
            <p>
              Public documents are being updated. Please contact the home for a
              copy.
            </p>
          )}
        </div>
        <aside className="help-panel">
          <h2>Need help?</h2>
          <p>Ask about the records or request a newer version.</p>
          <a href="/contact" className="button">
            Contact us
          </a>
        </aside>
      </div>
    </section>
  );
}
function Donate() {
  const d = useContent(),
    s = d.settings,
    p = d.pages.find((p) => p.id === "donate");
  return (
    <section className="container section">
      <Intro
        eyebrow="SUPPORT AMMA SEVA SADANAM"
        title={p.title}
        subtitle={p.subtitle}
      />
      {s.donationsVerified ? (
        <div className="donation-layout">
          <div>
            <span className="eyebrow">GIVE THROUGH AN EXISTING CAMPAIGN</span>
            <div className="campaigns">
              {[
                ["Milaap", s.milaap],
                ["GoFundMe", s.gofundme],
              ]
                .filter(([, u]) => u)
                .map(([n, u]) => (
                  <article key={n}>
                    <h2>{n}</h2>
                    <p>Visit the home’s linked campaign on {n}.</p>
                    <a
                      className="button"
                      href={u}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Give via {n} ↗
                    </a>
                  </article>
                ))}
            </div>
          </div>
          <aside className="bank">
            <h2>Bank transfer</h2>
            <p>
              <strong>{s.accountName}</strong>
              <br />
              {s.bankName}
            </p>
            <dl>
              {[
                ["Account number", s.accountNumber],
                ["IFSC", s.ifsc],
              ].map(([n, v]) => (
                <div key={n}>
                  <dt>{n}</dt>
                  <dd>
                    {v}
                    <Copy value={v} />
                  </dd>
                </div>
              ))}
            </dl>
            {s.qr && (
              <>
                <Picture id={s.qr} contain />
                <small>Paytm / UPI QR</small>
              </>
            )}
          </aside>
        </div>
      ) : (
        <div className="donation-inquiry">
          <div>
            <h2>Let’s find a way for you to help.</h2>
            <p>{p.body}</p>
            <p>
              Contact the home for current donation details and to discuss how
              you would like to contribute.
            </p>
            <div className="actions">
              <a href={"tel:" + s.phone} className="button">
                Call the home
              </a>
              <a href={"mailto:" + s.email} className="button outline">
                Email the team
              </a>
            </div>
          </div>
          <Picture id={p.cover} />
        </div>
      )}
      {s.budget?.length > 0 && s.budgetPeriod && (
        <section className="budget">
          <h2>What sustains the home</h2>
          <p>Budget period: {s.budgetPeriod}</p>
          {s.budget.map((r, i) => (
            <div key={i}>
              <span>{r.label}</span>
              <span>
                {new Intl.NumberFormat("en-IN", {
                  style: "currency",
                  currency: "INR",
                }).format(r.amount)}{" "}
                / {r.cadence}
              </span>
            </div>
          ))}
        </section>
      )}
      <div className="giving-options">
        <h2>Care takes many forms.</h2>
        <div className="care-grid">
          <div>
            <h3>Give your time</h3>
            <p>Ask about volunteering or arranging a visit.</p>
            <a href="/contact" className="text-link">
              Talk to the team →
            </a>
          </div>
          <div>
            <h3>Help with essentials</h3>
            <p>Speak with the home about its current needs.</p>
            <a href="/contact" className="text-link">
              Ask what’s needed →
            </a>
          </div>
          <div>
            <h3>Share the story</h3>
            <p>Help more people discover the home and its work.</p>
            <a
              href={s.facebook}
              target="_blank"
              rel="noreferrer"
              className="text-link"
            >
              Follow on Facebook ↗
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
function ContactPage() {
  const d = useContent(),
    s = d.settings,
    p = d.pages.find((p) => p.id === "contact");
  return (
    <section className="container section">
      <Intro eyebrow="COME SAY HELLO" title={p.title} subtitle={p.subtitle} />
      <div className="contact-grid">
        <div className="contact-actions">
          <span className="eyebrow">CALL THE HOME</span>
          <a className="contact-phone" href={"tel:" + s.phone}>
            {formatPhone(s.phone)}
          </a>
          <a className="button" href={"tel:" + s.phone}>
            Call now
          </a>
          <span className="eyebrow">EMAIL</span>
          <a className="contact-email" href={"mailto:" + s.email}>
            {s.email}
          </a>
          <a className="text-link" href={"mailto:" + s.email}>
            Send an email ↗
          </a>
        </div>
        <div className="visit">
          <Picture id={p.cover} priority />
          <h2>Visit Amma Seva Sadanam</h2>
          <p>{s.address}</p>
          <a
            className="button outline"
            href={s.directions}
            target="_blank"
            rel="noreferrer"
          >
            Open directions ↗
          </a>
        </div>
      </div>
      <div className="readable">
        <Prose text={p.body} />
      </div>
    </section>
  );
}
function Privacy() {
  return (
    <section className="container section readable privacy">
      <Intro title="Privacy & your visit" />
      <p>
        This website introduces Amma Seva Sadanam and its work. You can browse
        the public pages without creating an account.
      </p>
      <h2>Contacting the home</h2>
      <p>
        Phone and email links open your chosen app. Information you send
        directly is received by the home’s team.
      </p>
      <h2>Videos and external links</h2>
      <p>
        YouTube videos load after you choose Play. Facebook, YouTube, maps and
        donation platforms have their own privacy policies.
      </p>
      <h2>Staff access</h2>
      <p>
        The private content manager uses a session cookie to keep authorized
        staff signed in. Public browsing does not require this cookie.
      </p>
      <h2>Photos and public records</h2>
      <p>
        For questions about a photograph, name or document on this site, please
        contact the home so the team can review it.
      </p>
      <a href="/contact" className="button outline">
        Contact the team
      </a>
    </section>
  );
}
export function PublicSite({ path }) {
  const d = useContent(),
    required = {
      "/": "home",
      "/about": "about",
      "/life-at-the-home": "life",
      "/contact": "contact",
      "/donate": "donate",
    };
  if (required[path] && !d.pages.some((p) => p.id === required[path]))
    return (
      <>
        <Header path={path} />
        <main id="main">
          <NotFound />
        </main>
        <Footer />
      </>
    );
  let page;
  if (path === "/") page = <Home />;
  else if (path === "/about") page = <About />;
  else if (path === "/life-at-the-home") page = <Life />;
  else if (path === "/events") page = <Events />;
  else if (path.startsWith("/events/"))
    page = <EventDetail slug={path.split("/")[2]} />;
  else if (path === "/documents") page = <Documents />;
  else if (path === "/donate") page = <Donate />;
  else if (path === "/contact") page = <ContactPage />;
  else if (path === "/privacy") page = <Privacy />;
  else page = <NotFound />;
  return (
    <>
      <Header path={path} />
      <main id="main">{page}</main>
      <Footer />
    </>
  );
}
