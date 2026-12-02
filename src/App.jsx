import { createContext, useContext, useState } from "react";
import { PublicSite } from "./PublicSite.jsx";
import { Admin } from "./Admin.jsx";
export const Content = createContext(null);
export const useContent = () => useContext(Content);
export function App({ initialPath = "/", initialData }) {
  const [data, setData] = useState(initialData);
  const refresh = async () => {
    const r = await fetch("/api/content");
    if (!r.ok) throw new Error("Content unavailable.");
    setData(await r.json());
  };
  return (
    <Content.Provider
      value={{
        ...data,
        refresh,
        privateView: initialPath.startsWith("/admin"),
      }}
    >
      {initialPath.startsWith("/admin") ? (
        <Admin path={initialPath} />
      ) : (
        <PublicSite path={initialPath} />
      )}
    </Content.Provider>
  );
}
