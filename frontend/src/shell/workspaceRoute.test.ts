import { describe, expect, it } from "vitest";
import { articleSlug, workspaceRoute } from "./workspaceRoute";

const owner = { authenticated: true, username: "owner", role: "admin" } as const;
const reader = { authenticated: true, username: "visitor", role: "reader" } as const;

describe("workspace routing", () => {
  it("opens nested and encoded article paths without the article index", () => {
    const href = "/notes/folder/" + encodeURIComponent("笔记");
    expect(articleSlug(href)).toBe("folder/笔记");
    expect(workspaceRoute(href, "")).toMatchObject({ tab: { kind: "article", href, id: "article:folder/笔记" } });
    expect(workspaceRoute("/notes/folder/笔记", "")).toMatchObject({ tab: { href } });
  });

  it("keeps query parameters on folder-specific drafts and trailing slash redirects", () => {
    const query = "?path=docs%2F";
    expect(workspaceRoute("/new/", query, owner)).toEqual({ redirect: "/new" + query });
    expect(workspaceRoute("/new", query, owner)).toMatchObject({ tab: { detail: "docs/", href: "/new" + query } });
  });

  it("only opens management and draft tabs for the owner", () => {
    for (const path of ["/admin", "/new"]) {
      expect(workspaceRoute(path, "")).toEqual({ redirect: "/login" });
      expect(workspaceRoute(path, "", reader)).toEqual({ redirect: "/settings" });
      expect(workspaceRoute(path, "", owner)).toMatchObject({ tab: { href: path } });
    }
    expect(workspaceRoute("/login", "", owner)).toEqual({ redirect: "/admin" });
    expect(workspaceRoute("/register", "", reader)).toEqual({ redirect: "/settings" });
    expect(workspaceRoute("/register", "")).toMatchObject({ tab: { label: "Register" } });
  });

  it("handles invalid paths without throwing or leaving a stale article visible", () => {
    for (const path of ["/notes", "/notes/%E0", "/notes/%2E%2E", "/missing"]) {
      expect(workspaceRoute(path, "")).toMatchObject({ tab: { kind: "missing" } });
    }
  });
});
