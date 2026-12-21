export const paths = {
  login: "/account/login",
  register: "/account/register",
  settings: "/account/settings",
  admin: "/admin/articles",
  newArticle: "/admin/articles/new",
} as const;

const aliases = new Map([
  ["/login", paths.login],
  ["/register", paths.register],
  ["/settings", paths.settings],
  ["/account", paths.settings],
  ["/admin", paths.admin],
  ["/new", paths.newArticle],
]);

export function canonicalPath(path: string) {
  const normalized = path.replace(/\/+$/, "") || "/";
  return aliases.get(normalized) ?? normalized;
}

export function needsSession(path: string) {
  return [paths.login, paths.register, paths.admin, paths.newArticle].some(route => route === canonicalPath(path));
}

export function articleHref(slug: string) {
  return "/notes/" + slug.split("/").map(encodeURIComponent).join("/");
}

export function draftHref(folder: string) {
  return paths.newArticle + "?path=" + encodeURIComponent(folder);
}
