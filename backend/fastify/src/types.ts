import type { DatabaseSync } from "node:sqlite";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { AppConfig } from "./config.js";

export type SessionJwt = {
  sub: string;
  role: "admin" | "reader";
};

declare module "fastify" {
  interface FastifyInstance {
    config: AppConfig;
    db: DatabaseSync;
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: SessionJwt;
    user: SessionJwt;
  }
}
