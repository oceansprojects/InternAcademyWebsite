import dns from "node:dns/promises";
import net from "node:net";
import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminSession } from "@/lib/admin-auth";
import { validateSyllabusUrl } from "@/lib/syllabus";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;
const MAX_REDIRECTS = 2;
const FETCH_TIMEOUT_MS = 5_000;

const requestSchema = z.object({ url: z.string().min(1).max(2048) }).strict();

function isPrivateIpAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    const [a, b] = parts;
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (
      lower === "::1" ||
      lower === "::" ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      lower.startsWith("fe80:") ||
      lower.startsWith("::ffff:127.") ||
      lower.startsWith("::ffff:10.") ||
      lower.startsWith("::ffff:192.168.")
    ) {
      return true;
    }
  }
  return false;
}

async function assertPublicDestination(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host)) {
    if (isPrivateIpAddress(host)) {
      throw new Error("Blocked private IP destination.");
    }
    return parsed;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records.length) {
    throw new Error("Could not resolve host.");
  }
  for (const r of records) {
    if (isPrivateIpAddress(r.address)) {
      throw new Error("Host resolves to a restricted network address.");
    }
  }
  return parsed;
}

function isAllowedTargetHost(urlStr: string): boolean {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (
      h === "drive.google.com" ||
      h === "docs.google.com" ||
      h.endsWith(".googleusercontent.com")
    ) {
      return true;
    }
    return u.pathname.toLowerCase().endsWith(".pdf");
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const authCheck = await verifyAdminSession();
  if (!authCheck.authorized) {
    authCheck.response!.headers.set("Cache-Control", "no-store");
    return authCheck.response!;
  }

  try {
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const parsed = requestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Enter a URL to test." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const validation = validateSyllabusUrl(parsed.data.url);
    if (!validation.valid || !validation.normalized) {
      return NextResponse.json(
        {
          success: false,
          message: validation.error || "URL must be a Google Drive/Docs link or HTTPS .pdf URL.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    let currentUrl = validation.normalized.viewUrl;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      let hops = 0;
      while (hops <= MAX_REDIRECTS) {
        if (!isAllowedTargetHost(currentUrl)) {
          return NextResponse.json(
            {
              success: false,
              message: "Redirect targeted a non-allowed host or non-PDF destination.",
            },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        await assertPublicDestination(currentUrl);

        let res = await fetch(currentUrl, {
          method: "HEAD",
          redirect: "manual",
          signal: controller.signal,
        });
        await res.body?.cancel().catch(() => {});

        if (res.status === 405 || res.status === 501) {
          res = await fetch(currentUrl, {
            method: "GET",
            headers: { Range: "bytes=0-0" },
            redirect: "manual",
            signal: controller.signal,
          });
          await res.body?.cancel().catch(() => {});
        }

        if (res.status >= 300 && res.status < 400) {
          const location = res.headers.get("location");
          if (!location) {
            return NextResponse.json(
              {
                success: true,
                data: {
                  reachable: false,
                  httpStatus: res.status,
                  contentType: res.headers.get("content-type"),
                  note: "Redirect missing location header.",
                },
              },
              { status: 200, headers: NO_STORE_HEADERS }
            );
          }
          currentUrl = new URL(location, currentUrl).toString();
          hops++;
          continue;
        }

        const reachable = res.status >= 200 && res.status < 400;
        return NextResponse.json(
          {
            success: true,
            data: {
              reachable,
              httpStatus: res.status,
              contentType: res.headers.get("content-type"),
              note: reachable
                ? "Link responded cleanly. For Google Drive files, verify sharing is set to 'Anyone with the link'."
                : `Remote server responded with HTTP ${res.status}.`,
            },
          },
          { status: 200, headers: NO_STORE_HEADERS }
        );
      }

      return NextResponse.json(
        {
          success: true,
          data: {
            reachable: false,
            httpStatus: 310,
            contentType: null,
            note: "Too many redirects while testing link.",
          },
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unable to reach URL";
    return NextResponse.json(
      {
        success: false,
        message: msg.includes("aborted") ? "Link check timed out after 5 seconds." : msg,
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
}
