import React from "react";
import { hydrateRoot } from "react-dom/client";
import { App } from "./App.jsx";
import "./styles.css";

hydrateRoot(
  document.getElementById("root"),
  <React.StrictMode>
    <App
      initialPath={window.__PATH__ || location.pathname}
      initialData={window.__CONTENT__}
    />
  </React.StrictMode>,
);
