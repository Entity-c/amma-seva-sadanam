import { renderToString } from "react-dom/server";
import { App } from "./App.jsx";
export const render = (path, data) =>
  renderToString(<App initialPath={path} initialData={data} />);
export function pageTitle(path, data) {
  const names = {
    "/": "A home. A community. A little hope.",
    "/about": "Our story",
    "/life-at-the-home": "Life at the home",
    "/events": "Community events",
    "/documents": "Documents & reports",
    "/donate": "Support the home",
    "/contact": "Contact",
    "/privacy": "Privacy",
  };
  const event = data.events.find((e) => path === "/events/" + e.slug);
  return (
    (names[path] ||
      event?.title ||
      (path.startsWith("/admin") ? "Content manager" : "Page not found")) +
    " | Amma Seva Sadanam"
  );
}
