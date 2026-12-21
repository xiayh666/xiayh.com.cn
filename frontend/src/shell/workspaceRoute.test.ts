import { describe, expect, it } from "vitest";
import { articleSlug, workspaceRoute } from "./workspaceRoute";

const owner = { authenticated: true, username: "owner", role: "admin" } as const;
const reader = { authenticated: true, username: "visitor", role: "reader" } as const;

describe("workspace routing", () => {
  it.each([
    ["/login", "/account/login"],
    ["/register", "/account/register"],
    ["/settings", "/account/settings"],
    ["/account", "/account/settings"],
    ["/admin", "/admin/articles"],
    ["/new", "/admin/articles/new"],
  ])("redirects %s to %s without losing the query", (from, to) => {
    expect(workspaceRoute(from, "?path=docs%2F")).toEqual({ redirect: to + "?path=docs%2F" });
  });

  it("opens nested and encoded article paths without the article index", () => {
    const href = "/notes/folder/" + encodeURIComponent("笔记");
    expect(articleSlug(href)).toBe("folder/笔记");
    expect(workspaceRoute(href, "")).toMatchObject({ tab: { kind: "article", href, id: "article:folder/笔记" } });
    expect(workspaceRoute("/notes/folder/笔记", "")).toMatchObject({ tab: { href } });
  });

  it("keeps query parameters on folder-specific drafts and trailing slash redirects", () => {
    const query = "?path=docs%2F";
    expect(workspaceRoute("/new/", query, owner)).toEqual({ redirect: "/admin/articles/new" + query });
    expect(workspaceRoute("/admin/articles/new", query, owner)).toMatchObject({ tab: { detail: "docs/", href: "/admin/articles/new" + query } });
  });

  it("only opens management and draft tabs for the owner", () => {
    for (const path of ["/admin/articles", "/admin/articles/new"]) {
      expect(workspaceRoute(path, "")).toEqual({ redirect: "/account/login" });
      expect(workspaceRoute(path, "", reader)).toEqual({ redirect: "/account/settings" });
      expect(workspaceRoute(path, "", owner)).toMatchObject({ tab: { href: path } });
    }
    expect(workspaceRoute("/account/login", "", owner)).toEqual({ redirect: "/admin/articles" });
    expect(workspaceRoute("/account/register", "", reader)).toEqual({ redirect: "/account/settings" });
    expect(workspaceRoute("/account/register", "")).toMatchObject({ tab: { label: "Register" } });
  });

  it("handles invalid paths without throwing or leaving a stale article visible", () => {
    for (const path of ["/notes", "/notes/%E0", "/notes/%2E%2E", "/missing"]) {
      expect(workspaceRoute(path, "")).toMatchObject({ tab: { kind: "missing" } });
    }
  });
});
