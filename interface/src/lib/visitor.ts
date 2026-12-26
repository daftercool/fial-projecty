import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";

/**
 * People do not sign in. Each browser gets a random id, and conversations and
 * uploaded files belong to that id. The browser also sends it as a header, so
 * everything still works where cookies are blocked, such as inside a frame.
 */
const COOKIE = "la_visitor";
const HEADER = "x-visitor";
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isUuid = (value: unknown): value is string => typeof value === "string" && ID.test(value);

export async function readVisitor(): Promise<string | null> {
  const header = (await headers()).get(HEADER);
  if (isUuid(header)) return header.toLowerCase();
  const cookie = (await cookies()).get(COOKIE)?.value;
  return isUuid(cookie) ? cookie.toLowerCase() : null;
}

/** For route handlers only: creates the id when there is none yet. */
export async function requireVisitor(): Promise<string> {
  const id = (await readVisitor()) ?? randomUUID();
  const jar = await cookies();
  if (jar.get(COOKIE)?.value !== id) {
    const secure = (await headers()).get("x-forwarded-proto") === "https";
    jar.set(COOKIE, id, {
      httpOnly: true,
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      ...(secure ? { sameSite: "none", secure: true, partitioned: true } : { sameSite: "lax" }),
    });
  }
  return id;
}

/* ------------------------------------------------------------- Rate limits */

const hits = new Map<string, number[]>();

/** Allows `max` calls per `windowMs` for each key. Kept in memory on purpose. */
export function allow(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= max) return false;
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [id, times] of hits) if (now - (times.at(-1) ?? 0) > windowMs) hits.delete(id);
  return true;
}

export const problem = (detail: string, status = 400) => Response.json({ detail }, { status });
