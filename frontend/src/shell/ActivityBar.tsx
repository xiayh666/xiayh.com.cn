import { paths } from "../paths";
import type { Session } from "../api";
import { FileText, MessageSquare, ListTree, LogIn, Search, Settings } from "lucide-react";
import styles from "./AppLayout.module.css";

type SidebarView = "explorer" | "search" | "outline" | "comments";

export function ActivityBar({ sidebarView, pathname, session, setSidebarView, navigate }: {
  sidebarView: SidebarView;
  pathname: string;
  session?: Session;
  setSidebarView: (view: SidebarView) => void;
  navigate: (path: string) => void;
}) {
  return (
    <aside className={styles.activitybar} aria-label="Activity Bar">
      <button className={`${styles.action}${sidebarView === "explorer" ? ` ${styles.actionActive}` : ""}`} onClick={() => setSidebarView("explorer")} title="Explorer"><FileText /></button>
      <button className={`${styles.action}${sidebarView === "search" ? ` ${styles.actionActive}` : ""}`} onClick={() => setSidebarView("search")} title="Search"><Search /></button>
      <button className={`${styles.action}${sidebarView === "outline" ? ` ${styles.actionActive}` : ""}`} onClick={() => setSidebarView("outline")} title="Outline"><ListTree /></button>
      <button className={`${styles.action}${sidebarView === "comments" ? ` ${styles.actionActive}` : ""}`} onClick={() => setSidebarView("comments")} title="Comments"><MessageSquare /></button>
      <div className={styles.activitySpacer} />
      {session?.role !== "reader" && <button className={`${styles.action}${[paths.admin, paths.login, paths.register].some(route => route === pathname) ? ` ${styles.actionActive}` : ""}`} onClick={() => navigate(session?.role === "admin" ? paths.admin : paths.login)} title={session?.authenticated ? "Owner profile and article management" : "Login"}>
        {session?.authenticated ? <img className={styles.activityAvatar} src={import.meta.env.VITE_PROFILE_AVATAR?.trim() || "https://github.com/xiayh666.png?size=96"} alt="Owner avatar" /> : <LogIn />}
      </button>}
      <button className={`${styles.action}${pathname === paths.settings ? ` ${styles.actionActive}` : ""}`} onClick={() => navigate(paths.settings)} title="Settings"><Settings /></button>
    </aside>
  );
}
