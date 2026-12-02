import { useState, useEffect, useRef } from "react";
import { useContent } from "./App.jsx";
import { Picture, Brand, Prose } from "./components.jsx";
const sections = [
  "Overview",
  "Pages",
  "Events",
  "People",
  "Documents",
  "Media",
  "Settings",
];
export function Admin({ path }) {
  const d = useContent(),
    [session, setSession] = useState(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [records, setRecords] = useState([]),
    [edit, setEdit] = useState(null),
    [media, setMedia] = useState([]),
    [busy, setBusy] = useState(false),
    [preview, setPreview] = useState(false),
    [picker, setPicker] = useState(null),
    [history, setHistory] = useState([]),
    [search, setSearch] = useState("");
  const kind =
    path.split("/")[2] && path.split("/")[2] !== "login"
      ? path.split("/")[2]
      : "overview";
  const dialog = useRef(),
    pickerDialog = useRef();
  useEffect(() => {
    fetch("/api/session")
      .then((r) => r.json())
      .then(setSession)
      .catch(() => setError("Unable to check your session. Please reload."))
      .finally(() => setLoading(false));
  }, []);
  const request = async (url, options = {}) => {
    const r = await fetch(url, {
      ...options,
      headers: {
        ...(options.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        "X-CSRF-Token": session?.user?.csrf,
        ...options.headers,
      },
    });
    const j = await r.json();
    if (!r.ok) {
      if (r.status === 401) setSession((s) => ({ ...s, user: null }));
      throw new Error(j.error || "Please try again.");
    }
    return j;
  };
  async function load() {
    setError("");
    try {
      const m = await request("/api/admin/records?kind=media");
      setMedia(m);
      if (kind === "overview") {
        setHistory(await request("/api/admin/history"));
        return;
      }
      if (kind === "settings") {
        setEdit(await request("/api/admin/settings"));
        return;
      }
      const list = await request("/api/admin/records?kind=" + kind);
      setRecords(list);
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    if (session?.user) load();
  }, [session?.user?.id, kind]);
  useEffect(() => {
    if (preview) dialog.current?.showModal();
    else dialog.current?.close();
  }, [preview]);
  useEffect(() => {
    if (picker) pickerDialog.current?.showModal();
  }, [picker]);
  async function login(e, dev = false) {
    e?.preventDefault();
    setError("");
    setBusy(true);
    try {
      const values = dev
        ? {}
        : Object.fromEntries(new FormData(e.currentTarget));
      await request(dev ? "/api/dev-login" : "/api/login", {
        method: "POST",
        body: JSON.stringify(values),
      });
      location.href = "/admin";
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (loading)
    return (
      <main className="admin-loading">
        <Brand />
        <p role="status">Checking your session…</p>
      </main>
    );
  if (!session?.user)
    return (
      <main className="login-page">
        <div className="login-card">
          <Brand />
          <span className="eyebrow">CONTENT MANAGER</span>
          <h1>Welcome back.</h1>
          <p>Sign in to update the website.</p>
          <form onSubmit={login}>
            <label>
              Email address
              <input
                name="email"
                type="email"
                required
                autoComplete="username"
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
              />
            </label>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="button" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <p className="muted small">
            For access or password help, contact the organization’s website
            administrator.
          </p>
          {session?.localPreview && (
            <div className="preview-login">
              <p>Local development preview</p>
              <button
                className="button outline"
                onClick={(e) => login(e, true)}
                disabled={busy}
              >
                Open preview editor
              </button>
            </div>
          )}
          <a className="text-link" href="/">
            ← Back to the website
          </a>
        </div>
        <div className="login-photo">
          <Picture id="building" priority />
        </div>
      </main>
    );
  function choose(r) {
    setEdit({
      ...r,
      ...r.pendingDraft,
      revision: r.revision,
      pendingDraft: undefined,
    });
    setError("");
    setNotice("");
    window.scrollTo({ top: 0 });
  }
  function create() {
    setEdit({
      kind,
      title: "",
      slug: "",
      subtitle: "",
      body: "",
      status: "draft",
      category:
        kind === "people"
          ? "Trustee"
          : kind === "documents"
            ? "Registration & governance"
            : "Shared celebrations",
      cover: "",
      gallery: [],
      date: "",
      video: "",
      permission: false,
      showName: false,
      showPhoto: false,
    });
    setError("");
    setNotice("");
  }
  async function saveRecord(status) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = { ...edit, status };
      if (!payload.slug && kind !== "media")
        payload.slug = payload.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
      const r = await request("/api/admin/records", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      choose(r);
      setNotice(
        status === "published"
          ? "Published. The public website is updated."
          : status === "archived"
            ? "Hidden from the public website."
            : "Draft saved.",
      );
      await load();
      await d.refresh();
      setPreview(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function upload(file, doc = false) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const f = new FormData();
      f.append("file", file);
      const r = await request("/api/admin/upload", { method: "POST", body: f });
      setMedia((m) => [r, ...m]);
      if (doc) {
        if (r.mediaKind !== "pdf")
          throw new Error("Choose a PDF for this document.");
        setEdit((e) => ({ ...e, file: r.file, bytes: r.bytes }));
      } else if (kind === "media" && !picker) {
        choose(r);
      } else if (picker === "gallery") {
        setEdit((e) => ({ ...e, gallery: [...(e.gallery || []), r.id] }));
      } else {
        setEdit((e) => ({ ...e, cover: r.id }));
      }
      setNotice(
        "Upload saved privately. Add a description and confirm permission in Media before publishing.",
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function field(label, key, type = "text", options) {
    return (
      <label>
        {label}
        {options ? (
          <select
            value={edit[key] || ""}
            onChange={(e) => setEdit({ ...edit, [key]: e.target.value })}
          >
            {options.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        ) : type === "textarea" ? (
          <textarea
            value={edit[key] || ""}
            onChange={(e) => setEdit({ ...edit, [key]: e.target.value })}
            rows={key === "body" ? 8 : 3}
          />
        ) : (
          <input
            type={type}
            readOnly={
              key === "slug" &&
              !!edit.id &&
              ["documents", "pages"].includes(kind)
            }
            value={edit[key] ?? ""}
            onChange={(e) =>
              setEdit({
                ...edit,
                [key]:
                  type === "number" ? Number(e.target.value) : e.target.value,
              })
            }
          />
        )}
      </label>
    );
  }
  function check(label, key) {
    return (
      <label className="checkbox">
        <input
          type="checkbox"
          checked={!!edit[key]}
          onChange={(e) => setEdit({ ...edit, [key]: e.target.checked })}
        />
        <span>{label}</span>
      </label>
    );
  }
  const mediaRecord = (id) => media.find((m) => m.id === id);
  return (
    <div className="admin-shell">
      <header className="admin-header">
        <Brand />
        <div>
          <a href="/" target="_blank" rel="noreferrer">
            Open website ↗
          </a>
          <button
            onClick={async () => {
              await request("/api/logout", { method: "POST", body: "{}" });
              location.href = "/admin/login";
            }}
          >
            Sign out
          </button>
        </div>
      </header>
      <aside className="admin-sidebar">
        <nav aria-label="Content manager">
          {sections.map((s) => (
            <a
              key={s}
              href={"/admin" + (s === "Overview" ? "" : "/" + s.toLowerCase())}
              aria-current={s.toLowerCase() === kind ? "page" : undefined}
            >
              {s}
            </a>
          ))}
        </nav>
        <small>
          English content
          <br />
          Authenticated staff access
        </small>
      </aside>
      <main className="admin-main">
        <div className="admin-title">
          <div>
            <span className="breadcrumb">Content manager / {kind}</span>
            <h1>
              {kind === "overview"
                ? "Welcome to your website."
                : kind === "settings"
                  ? "Website settings"
                  : edit
                    ? edit.id
                      ? "Edit " +
                        (kind === "people" ? "person" : kind.slice(0, -1))
                      : "Create " +
                        (kind === "people" ? "person" : kind.slice(0, -1))
                    : sections.find((s) => s.toLowerCase() === kind)}
            </h1>
          </div>
          {!edit && kind !== "overview" && kind !== "settings" && (
            <button className="button" onClick={create}>
              Add{" "}
              {kind === "people"
                ? "person"
                : kind === "media"
                  ? "media"
                  : kind.slice(0, -1)}
            </button>
          )}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {kind === "overview" ? (
          <>
            <p className="intro-copy">
              Create a story or update what visitors see.
            </p>
            <div className="dashboard-actions">
              {[
                ["Events", "Story, gallery and video"],
                ["People", "Trustees, staff, volunteers and residents"],
                ["Documents", "Public PDFs, categories and stable links"],
              ].map(([s, t]) => (
                <a key={s} href={"/admin/" + s.toLowerCase()}>
                  <h2>Add or edit {s.toLowerCase()}</h2>
                  <p>{t}</p>
                  <span className="text-link">Open {s.toLowerCase()} →</span>
                </a>
              ))}
            </div>
            <h2>Recent changes</h2>
            <div className="history">
              {history.slice(0, 10).map((h, i) => (
                <div key={i}>
                  <span>{h.title || h.record_id}</span>
                  <span>{h.action}</span>
                  <time>{new Date(h.created).toLocaleString()}</time>
                </div>
              ))}
            </div>
          </>
        ) : kind === "settings" && edit ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                setEdit(
                  await request("/api/admin/settings", {
                    method: "PUT",
                    body: JSON.stringify(edit),
                  }),
                );
                setNotice("Settings saved.");
                await d.refresh();
              } catch (e) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
            className="settings-form"
          >
            <h2>Contact & social links</h2>
            <div className="form-grid">
              {field("Organization name", "name")}
              {field("Phone", "phone")}
              {field("Email", "email", "email")}
              {field("Address", "address", "textarea")}
              {field("Directions link", "directions", "url")}
              {field("Facebook link", "facebook", "url")}
              {field("YouTube link", "youtube", "url")}
            </div>
            <h2>Donation options</h2>
            <p>
              Enable these only after the organization has checked the
              recipients, links and bank details. Visitors otherwise receive a
              useful Contact route.
            </p>
            <div className="form-grid">
              {field("Milaap campaign", "milaap", "url")}
              {field("GoFundMe campaign", "gofundme", "url")}
              {field("Bank name", "bankName")}
              {field("Recipient name", "accountName")}
              {field("Account number", "accountNumber")}
              {field("IFSC", "ifsc")}
            </div>
            <h3>Donation QR image</h3>
            {edit.qr && <Picture id={edit.qr} className="qr-preview" />}
            <button
              type="button"
              className="button outline"
              onClick={() => setPicker("qr")}
            >
              Choose QR image
            </button>
            {check(
              "The organization has verified these donation options. Enable them on the public website.",
              "donationsVerified",
            )}
            <h2>Published budget (optional)</h2>
            {field("Budget period", "budgetPeriod")}
            <p className="small">
              Enter dated, approved figures. Monthly and annual lines remain
              separate.
            </p>
            {(edit.budget || []).map((r, i) => (
              <div className="budget-editor" key={i}>
                <input
                  aria-label={"Budget label " + (i + 1)}
                  value={r.label}
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      budget: edit.budget.map((x, j) =>
                        j === i ? { ...x, label: e.target.value } : x,
                      ),
                    })
                  }
                />
                <input
                  aria-label={"Budget amount INR " + (i + 1)}
                  type="number"
                  min="0"
                  value={r.amount}
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      budget: edit.budget.map((x, j) =>
                        j === i ? { ...x, amount: Number(e.target.value) } : x,
                      ),
                    })
                  }
                />
                <select
                  aria-label={"Budget frequency " + (i + 1)}
                  value={r.cadence}
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      budget: edit.budget.map((x, j) =>
                        j === i ? { ...x, cadence: e.target.value } : x,
                      ),
                    })
                  }
                >
                  <option>monthly</option>
                  <option>annual</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setEdit({
                      ...edit,
                      budget: edit.budget.filter((x, j) => j !== i),
                    })
                  }
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              className="button outline"
              onClick={() =>
                setEdit({
                  ...edit,
                  budget: [
                    ...(edit.budget || []),
                    { label: "", amount: 0, cadence: "monthly" },
                  ],
                })
              }
            >
              Add budget line
            </button>
            <button className="button" disabled={busy}>
              Save settings
            </button>
          </form>
        ) : edit ? (
          <>
            <div className="editor-actions">
              <button
                className="button outline"
                onClick={() => {
                  setEdit(null);
                  setNotice("");
                }}
              >
                ← Back to list
              </button>
              <button
                className="button outline"
                disabled={busy}
                onClick={() => saveRecord("draft")}
              >
                Save draft
              </button>
              <button
                className="button outline"
                onClick={() => setPreview(true)}
              >
                Preview
              </button>
              <button
                className="button"
                disabled={busy}
                onClick={() => setPreview(true)}
              >
                Review & publish
              </button>
            </div>
            <div className="editor-grid">
              <div className="editor-fields">
                {field(kind === "people" ? "Display name" : "Title", "title")}
                {kind !== "media" && field("URL slug", "slug")}
                {kind === "pages" &&
                  edit.id === "home" &&
                  field("Eyebrow", "eyebrow")}
                {kind === "pages" &&
                  edit.id === "home" &&
                  field(
                    "Short introduction for phones",
                    "mobileSubtitle",
                    "textarea",
                  )}
                {["events", "documents", "people"].includes(kind) &&
                  field(
                    "Category",
                    "category",
                    "text",
                    kind === "people"
                      ? ["Trustee", "Staff", "Volunteer", "Resident"]
                      : kind === "documents"
                        ? [
                            "Registration & governance",
                            "Tax documentation",
                            "Reports",
                            "Historical records",
                          ]
                        : [
                            "Shared celebrations",
                            "Community care",
                            "Supporters & visitors",
                            "Video archive",
                          ],
                  )}
                {kind === "people" && field("Role / title", "role")}
                {kind === "events" &&
                  field("Event date (optional)", "date", "date")}
                {["pages", "events"].includes(kind) &&
                  field("Short introduction", "subtitle", "textarea")}
                {kind !== "media" &&
                  field(
                    kind === "people" ? "Biography" : "Story / description",
                    "body",
                    "textarea",
                  )}
                {kind === "events" && (
                  <>
                    {field("Video link (optional)", "video")}
                    <button
                      className="button outline"
                      onClick={() => setPicker("video")}
                    >
                      Choose uploaded video
                    </button>
                    {field("Transcript (optional)", "transcript", "textarea")}
                    {check("Feature this event", "featured")}
                  </>
                )}
                {kind === "documents" && (
                  <>
                    <label>
                      Replacement public PDF
                      <input
                        type="file"
                        accept="application/pdf"
                        onChange={(e) => upload(e.target.files[0], true)}
                      />
                    </label>
                    {edit.file && (
                      <p className="notice">
                        A PDF is attached. It replaces the file only when you
                        publish.
                      </p>
                    )}
                    {field("Page count (optional)", "pages", "number")}
                  </>
                )}
                {kind === "media" && (
                  <>
                    {field("Image description / alt text", "alt", "textarea")}
                    {field("Caption (optional)", "caption", "textarea")}
                  </>
                )}
                {kind === "people" && (
                  <>
                    <h2>Public profile</h2>
                    {check("Show display name on the public site", "showName")}
                    {check("Show portrait on the public site", "showPhoto")}
                    <p className="small">
                      Resident photos and names are separate publication
                      choices. Keep internal medical or identity records outside
                      this editor.
                    </p>
                  </>
                )}
                {check(
                  kind === "documents"
                    ? "I have checked the public copy for personal details and verified its title and period."
                    : "I have permission to publish this content, including its photo, caption and display name.",
                  "permission",
                )}
                {edit.id && (
                  <button
                    className="text-button danger"
                    disabled={busy}
                    onClick={() => saveRecord("archived")}
                  >
                    Hide from public website
                  </button>
                )}
              </div>
              <aside className="editor-media">
                <h2>{kind === "people" ? "Portrait" : "Cover photo"}</h2>
                {(edit.cover ||
                  (kind === "media" &&
                    edit.mediaKind === "image" &&
                    edit.id)) && (
                  <Picture
                    id={edit.cover || edit.id}
                    alt={edit.alt || edit.title}
                  />
                )}
                {kind === "media" && edit.mediaKind === "video" && (
                  <video controls src={"/media/" + edit.id} />
                )}{" "}
                {kind === "media" && edit.mediaKind === "pdf" && (
                  <a
                    className="button outline"
                    href={"/media/" + edit.id}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open PDF
                  </a>
                )}
                <button
                  className="button outline"
                  onClick={() => setPicker("cover")}
                >
                  Choose from media
                </button>
                <label className="upload-label">
                  Upload a file
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,video/mp4,application/pdf"
                    onChange={(e) => upload(e.target.files[0])}
                  />
                </label>
                {kind === "events" || kind === "pages" ? (
                  <>
                    <h2>Gallery</h2>
                    <button
                      className="button outline"
                      onClick={() => setPicker("gallery")}
                    >
                      Add photos
                    </button>
                    <div className="gallery-editor">
                      {(edit.gallery || []).map((id, i) => (
                        <div key={id}>
                          <Picture id={id} />
                          <span>{mediaRecord(id)?.title || id}</span>
                          <div>
                            <button
                              disabled={!i}
                              onClick={() => {
                                const g = [...edit.gallery];
                                [g[i - 1], g[i]] = [g[i], g[i - 1]];
                                setEdit({ ...edit, gallery: g });
                              }}
                              aria-label={"Move photo " + (i + 1) + " earlier"}
                            >
                              ↑
                            </button>
                            <button
                              onClick={() =>
                                setEdit({
                                  ...edit,
                                  gallery: edit.gallery.filter((v) => v !== id),
                                })
                              }
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : null}
                <p className="small">
                  Drafts are private. Public media can be withdrawn in Media;
                  old direct links then stop working.
                </p>
              </aside>
            </div>
          </>
        ) : (
          <>
            <div className="list-tools">
              <label>
                Find content
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search titles or categories"
                />
              </label>
              <span>{records.length} items</span>
            </div>
            {kind === "media" && (
              <label className="upload-label">
                Upload new media
                <input
                  type="file"
                  accept="image/*,application/pdf,video/mp4"
                  onChange={(e) => upload(e.target.files[0])}
                />
              </label>
            )}
            <div
              className={
                "record-list " + (kind === "media" ? "media-list" : "")
              }
            >
              {records
                .filter((r) =>
                  (r.title + " " + r.category)
                    .toLowerCase()
                    .includes(search.toLowerCase()),
                )
                .map((r) => (
                  <button key={r.id} onClick={() => choose(r)}>
                    {kind === "media" && r.mediaKind === "image" ? (
                      <Picture id={r.id} alt={r.alt || r.title} />
                    ) : r.cover ? (
                      <Picture id={r.cover} alt={r.title} />
                    ) : null}
                    <span>
                      <strong>{r.title}</strong>
                      <small>{r.category || r.mediaKind || r.slug}</small>
                    </span>
                    <span className={"status " + r.status}>
                      {r.pendingDraft ? "Published / draft changes" : r.status}
                    </span>
                    <span>Edit →</span>
                  </button>
                ))}
            </div>
            {!records.length && (
              <p className="empty">
                Nothing here yet. Add your first item above.
              </p>
            )}
          </>
        )}
      </main>
      <dialog
        ref={dialog}
        className="publish-dialog"
        onClose={() => setPreview(false)}
      >
        <div className="dialog-heading">
          <h2>Public preview</h2>
          <button
            onClick={() => {
              dialog.current.close();
              setPreview(false);
            }}
          >
            Close
          </button>
        </div>
        {edit && (
          <>
            <span className="eyebrow">{edit.category || kind}</span>
            <h1>{edit.title}</h1>
            {edit.cover && <Picture id={edit.cover} />}
            <p className="intro-copy">{edit.subtitle}</p>
            <Prose text={edit.body} />
            {kind === "documents" && edit.file && (
              <a
                className="button outline"
                href={"/documents/" + edit.slug + "/file"}
                target="_blank"
                rel="noreferrer"
              >
                View saved PDF
              </a>
            )}
            <div className="publish-confirm">
              {!edit.permission && (
                <p>
                  Confirm publication permission in the editor before
                  publishing.
                </p>
              )}
              <button
                className="button"
                disabled={busy}
                onClick={() => saveRecord("published")}
              >
                Publish this{" "}
                {kind === "people"
                  ? "profile"
                  : kind === "documents"
                    ? "document"
                    : "item"}
              </button>
              <button
                className="button outline"
                onClick={() => {
                  dialog.current.close();
                  setPreview(false);
                }}
              >
                Keep editing
              </button>
            </div>
          </>
        )}
      </dialog>
      <dialog
        ref={pickerDialog}
        className="media-picker"
        onClose={() => setPicker(null)}
      >
        <div className="dialog-heading">
          <h2>Choose media</h2>
          <button
            onClick={() => {
              pickerDialog.current.close();
              setPicker(null);
            }}
          >
            Close
          </button>
        </div>
        <div className="media-picker-grid">
          {media
            .filter(
              (m) => m.mediaKind === (picker === "video" ? "video" : "image"),
            )
            .map((m) => (
              <button
                key={m.id}
                onClick={() => {
                  setEdit((e) =>
                    picker === "gallery"
                      ? {
                          ...e,
                          gallery: [...new Set([...(e.gallery || []), m.id])],
                        }
                      : picker === "qr"
                        ? { ...e, qr: m.id }
                        : picker === "video"
                          ? { ...e, video: "/media/" + m.id }
                          : { ...e, cover: m.id },
                  );
                  pickerDialog.current.close();
                  setPicker(null);
                }}
              >
                {m.mediaKind === "video" ? (
                  <video src={"/media/" + m.id} preload="metadata" />
                ) : (
                  <Picture id={m.id} alt={m.alt || m.title} />
                )}
                <span>{m.title}</span>
                <small>{m.status}</small>
              </button>
            ))}
        </div>
      </dialog>
    </div>
  );
}
