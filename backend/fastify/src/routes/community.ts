import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { hashPassword, verifyPassword } from "../lib/password.js";
import type { SessionJwt } from "../types.js";
import { visibilityClause } from "../services/notes.js";

export type LoginBody = { username: string; password: string };
export const loginOptions = {
  config: { rateLimit: { max: 5, timeWindow: "1 minute" } },
  schema: {
    body: {
      type: "object", additionalProperties: false, required: ["username", "password"],
      properties: {
        username: { type: "string", minLength: 1, maxLength: 100 },
        password: { type: "string", minLength: 1, maxLength: 1024 },
      },
    },
  },
};

export async function getSession(request: FastifyRequest): Promise<SessionJwt | null> {
  if (!request.cookies[request.server.config.cookieName] && !request.headers.authorization) return null;
  try {
    await request.jwtVerify();
    const { role, sub } = request.user;
    return role === "admin" || role === "reader" ? { role, sub } : null;
  } catch {
    return null;
  }
}

async function signIn(reply: FastifyReply, user: SessionJwt) {
  const config = reply.server.config;
  const token = await reply.jwtSign(user);
  reply.setCookie(config.cookieName, token, {
    path: "/", httpOnly: true, secure: config.cookieSecure, sameSite: "strict", maxAge: 8 * 60 * 60,
  });
  return { ok: true, csrfToken: "same-site-cookie", role: user.role, username: user.sub };
}

export async function login(request: FastifyRequest<{ Body: LoginBody }>, reply: FastifyReply, adminOnly = false) {
  const { config, db } = request.server;
  const { username, password } = request.body;
  const admin = username === config.adminUsername;
  const reader = !admin && !adminOnly
    ? db.prepare("SELECT username, password_hash FROM readers WHERE username = ?").get(username.trim().normalize("NFKC"))
    : undefined;
  const hash = admin || adminOnly ? config.adminPassword : String(reader?.password_hash ?? "");
  if (!await verifyPassword(password, hash) || (!admin && !reader)) return reply.unauthorized("Invalid credentials");
  return signIn(reply, admin ? { sub: username, role: "admin" } : { sub: String(reader?.username), role: "reader" });
}

export async function logout(request: FastifyRequest, reply: FastifyReply) {
  reply.clearCookie(request.server.config.cookieName, { path: "/" });
  return { ok: true };
}

export async function communityRoutes(app: FastifyInstance) {
  app.post<{ Body: LoginBody }>("/login", loginOptions, (request, reply) => login(request, reply));
  app.post("/logout", logout);
  app.post<{ Body: LoginBody }>("/register", loginOptions, async (request, reply) => {
    const username = request.body.username.trim().normalize("NFKC");
    const password = request.body.password;
    if (!/^[\p{L}\p{N}_-]{2,32}$/u.test(username)) return reply.badRequest("Use 2–32 letters, numbers, underscores or hyphens.");
    if (password.trim().length < 8) return reply.badRequest("Use at least 8 characters for your password.");
    if (username.toLowerCase() === app.config.adminUsername.normalize("NFKC").toLowerCase()) {
      return reply.conflict("Username unavailable");
    }
    const hash = await hashPassword(password);
    const result = app.db.prepare("INSERT INTO readers(username, password_hash) VALUES (?, ?) ON CONFLICT DO NOTHING").run(username, hash);
    if (!result.changes) return reply.conflict("Username unavailable");
    return signIn(reply, { sub: username, role: "reader" });
  });

  const document = (slug: string, user: SessionJwt | null) => app.db.prepare(
    `SELECT id, title FROM documents WHERE slug = ? AND ${visibilityClause(user?.role === "admin")}`,
  ).get(slug) as { id: number; title: string } | undefined;

  type Thread = { Params: { "*": string }; Querystring: { before?: number } };
  app.get<Thread>("/comments/*", {
    schema: { querystring: { type: "object", properties: { before: { type: "integer", minimum: 1, maximum: Number.MAX_SAFE_INTEGER } } } },
  }, async (request, reply) => {
    reply.header("cache-control", "no-store");
    const note = document(request.params["*"], await getSession(request));
    if (!note) return reply.notFound("Note not found");
    const rows = app.db.prepare(`
      SELECT id, author, role, body, created_at AS createdAt FROM comments
      WHERE document_id = ? AND id < ? ORDER BY id DESC LIMIT 31
    `).all(note.id, request.query.before ?? Number.MAX_SAFE_INTEGER);
    return { title: note.title, items: rows.slice(0, 30), next: rows.length > 30 ? rows[29]?.id : null };
  });

  app.post<Thread & { Body: { body: string } }>("/comments/*", {
    config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
    schema: { body: { type: "object", required: ["body"], properties: { body: { type: "string", maxLength: 2000 } } } },
  }, async (request, reply) => {
    const user = await getSession(request);
    if (!user) return reply.unauthorized("Login required");
    const note = document(request.params["*"], user);
    if (!note) return reply.notFound("Note not found");
    const body = request.body.body.trim();
    if (!body) return reply.badRequest("Write a comment first.");
    app.db.prepare("INSERT INTO comments(document_id, author, role, body, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(note.id, user.sub, user.role, body, new Date().toISOString());
    return reply.code(201).send({ ok: true });
  });
}
