import type { Request, Response } from "express";

export type Upstream = {
  baseUrl: string;
};

function buildUrl(baseUrl: string, path: string, query: string | undefined) {
  const normalizedBase = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${normalizedBase}${normalizedPath}`;
  return query ? `${url}?${query}` : url;
}

function copyRequestHeaders(req: Request): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") {
      headers[key] = value;
    }
  }

  delete headers.host;
  delete headers.connection;
  delete headers["content-length"];
  delete headers["transfer-encoding"];

  return headers;
}

export async function proxyHttp(req: Request, res: Response, upstream: Upstream, upstreamPath: string) {
  const url = buildUrl(upstream.baseUrl, upstreamPath, req.originalUrl.split("?")[1]);
  const headers = copyRequestHeaders(req);
  const body =
    req.method !== "GET" && req.method !== "HEAD"
      ? req.body && typeof req.body === "string"
        ? req.body
        : JSON.stringify(req.body ?? {})
      : undefined;

  const init: RequestInit = {
    method: req.method,
    headers,
    redirect: "manual",
    body
  };

  if (body !== undefined) {
    if (!headers["content-type"]) {
      headers["content-type"] = "application/json";
    }
  }

  const upstreamRes = await fetch(url, init);
  res.status(upstreamRes.status);

  upstreamRes.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower === "transfer-encoding") return;
    res.setHeader(key, value);
  });

  const contentType = upstreamRes.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const json = await upstreamRes.json().catch(() => null);
    res.json(json);
    return;
  }

  const buf = Buffer.from(await upstreamRes.arrayBuffer());
  res.send(buf);
}
