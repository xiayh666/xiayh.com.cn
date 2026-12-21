import { paths, articleHref, canonicalPath } from "../paths";
import type { NoteSummary, Session } from "../api";
import type { EditorTabModel } from "./EditorTabs";

export const welcomeTab: EditorTabModel = { id: "welcome", kind: "welcome", label: "Welcome", href: "/", kept: true };

export function articleSlug(path: string) {
  if (!path.startsWith("/notes/")) return "";
  try {
    const slug = decodeURIComponent(path.slice(7));
    return slug.split("/").every((part) => part && part !== "." && part !== "..") ? slug : "";
  } catch {
    return "";
  }
}

export function workspaceRoute(path: string, search: string, session?: Session, note?: NoteSummary):
  { tab: EditorTabModel } | { redirect: string } {
  const normalized = canonicalPath(path);
  if (normalized !== path) return { redirect: normalized + search };
  if (path === "/") return { tab: welcomeTab };
  if (path === paths.settings) return { tab: { id: "settings", kind: "settings", label: "Settings", href: path, kept: true } };
  if (path === paths.login || path === paths.register || path === paths.admin) {
    const target = session?.role === "admin" ? paths.admin : session?.authenticated ? paths.settings : path === paths.admin ? paths.login : path;
    if (target !== path) return { redirect: target };
    const label = path === paths.register ? "Register" : path === paths.admin ? "Articles" : "Login";
    return { tab: { id: "account", kind: "login", label, href: path, kept: true } };
  }
  if (path === paths.newArticle) {
    if (session?.role !== "admin") return { redirect: session?.authenticated ? paths.settings : paths.login };
    const folder = new URLSearchParams(search).get("path") ?? "";
    return { tab: { id: "new-article:" + folder, kind: "new-article", label: "Untitled.md", href: path + search, detail: folder, kept: true } };
  }
  const slug = articleSlug(path);
  if (slug) {
    const href = articleHref(slug);
    return { tab: {
      id: "article:" + slug, kind: "article", label: note?.path.split("/").at(-1) || slug.split("/").at(-1) || slug,
      href, detail: note?.path, kept: true,
    } };
  }
  return { tab: { id: "missing", kind: "missing", label: "404", href: path, kept: true } };
}
