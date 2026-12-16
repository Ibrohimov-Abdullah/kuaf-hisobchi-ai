import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { HttpError } from "./auth";

/** Wrap a route handler: consistent JSON errors, no stack traces leaked to the client. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<unknown>) {
  return async (...args: A) => {
    try {
      const out = await fn(...args);
      if (out instanceof Response) return out;
      return NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) {
        return NextResponse.json({ error: "Ma'lumot noto'g'ri", issues: e.issues.map((i) => i.path.join(".") + ": " + i.message) }, { status: 400 });
      }
      console.error(e);
      return NextResponse.json({ error: "Server xatosi" }, { status: 500 });
    }
  };
}
