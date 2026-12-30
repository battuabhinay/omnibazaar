import { handleApiRequest } from "../../src/server/apiHandler.ts";
import { marketplaceDb } from "../../src/server/marketplaceDb.ts";
import type { RuntimeEnv } from "../../src/server/runtimeEnv.ts";

interface CloudflarePagesContext {
  request: Request;
  env: RuntimeEnv;
}

export async function onRequest(context: CloudflarePagesContext): Promise<Response> {
  const { request, env } = context;
  const runtimeEnv: RuntimeEnv = {
    ...(env || {}),
    CF_PAGES: "1",
  };

  const url = new URL(request.url);
  const headers: Record<string, string | undefined> = {};
  request.headers.forEach((value, key) => {
    headers[key] = value;
  });
  if (!headers["x-forwarded-proto"]) {
    headers["x-forwarded-proto"] = url.protocol.replace(":", "");
  }

  let parsedBody: unknown = undefined;
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    try {
      const contentType = request.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        parsedBody = await request.json();
      }
    } catch {
      parsedBody = undefined;
    }
  }

  const result = await handleApiRequest({
    method,
    pathname: url.pathname,
    searchParams: url.searchParams,
    headers,
    body: parsedBody,
    env: runtimeEnv,
  });

  await marketplaceDb.flushPendingSave();

  if (result.status >= 300 && result.status < 400 && result.headers?.Location) {
    return new Response(null, {
      status: result.status,
      headers: {
        "Cache-Control": "no-store",
        ...result.headers,
      },
    });
  }

  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...(result.headers || {}),
    },
  });
}
