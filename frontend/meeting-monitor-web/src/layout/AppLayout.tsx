import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { SidebarNav } from "./SidebarNav";
import { useAuth } from "../auth/useAuth";
import "./AppLayout.css";

export default function AppLayout() {
  const [open, setOpen] = useState(true);
  const { user, logout } = useAuth();
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window === "undefined") return "light";
    const stored = window.localStorage.getItem("amm-theme");
    if (stored === "dark" || stored === "light") return stored;
    const prefersDark =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    return prefersDark ? "dark" : "light";
  });

  useEffect(() => {
    document.body.classList.toggle("theme-dark", theme === "dark");
    window.localStorage.setItem("amm-theme", theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }

  return (
    <div className="app-layout">
      <aside className={`app-sidebar ${open ? "expanded" : "collapsed"}`}>
        <div className="sidebar-header">
          <button
            type="button"
            className="sidebar-toggle"
            onClick={() => setOpen((prev) => !prev)}
            aria-label="Toggle sidebar"
          >
            <span className="sidebar-toggle-icon" aria-hidden="true" />
          </button>
        </div>
        <SidebarNav collapsed={!open} />
        {user ? (
          <div className={`sidebar-footer ${open ? "expanded" : "collapsed"}`}>
            {open ? (
              <div className="sidebar-footer__details">
                <div className="sidebar-footer__name">{user.username || "Member"}</div>
                <button type="button" className="sidebar-footer__signout" onClick={logout}>
                  Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="sidebar-footer__signout-icon"
                onClick={logout}
                aria-label="Sign out"
              >
                ⎋
              </button>
            )}
          </div>
        ) : null}
      </aside>

      <div className={`app-main ${open ? "with-sidebar" : "with-sidebar-collapsed"}`}>
        <header className="app-topbar">
          <div className="topbar-title">AI Meeting Monitor</div>
          <div className="topbar-actions">
            <button
              type="button"
              className="topbar-theme-toggle"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? "☀️" : "🌙"}
            </button>
          </div>
        </header>

        <main className="app-content">
          <div className="app-content-inner">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
