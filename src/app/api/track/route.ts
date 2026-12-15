import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { canManageStore } from "@/lib/auth";
import { ipFrom } from "@/lib/client-info";
import { prisma } from "@/lib/prisma";
import { allow } from "@/lib/rate-limit";
import { SOURCE_COOKIE, VISITOR_COOKIE, countryFrom, visitSource } from "@/lib/visits";

const schema = z.object({
  storeId: z.string().min(1).max(40),
  productId: z.string().min(1).max(40).optional(),
  path: z.string().startsWith("/s/").max(200),
  source: z.string().max(60),
  referrer: z.string().max(500),
});

const BOTS = /bot|crawl|spider|preview|facebookexternalhit|headless/i;

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 400 });
  const { storeId, productId, path } = parsed.data;

  const done = new NextResponse(null, { status: 204 });
  if (BOTS.test(request.headers.get("user-agent") ?? "")) return done;
  if (!(await allow("track", ipFrom(request.headers), 600, 10 * 60))) return done;

  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { id: true, products: { where: { id: productId ?? "" }, select: { id: true } } },
  });
  // Les visites de l'équipe de la boutique ne comptent pas.
  if (!store || (await canManageStore(storeId))) return done;

  const visitor = request.cookies.get(VISITOR_COOKIE)?.value;
  const sessionId = visitor && /^[0-9a-f-]{36}$/.test(visitor) ? visitor : randomUUID();
  const external = visitSource(parsed.data.source, parsed.data.referrer, request.nextUrl.host);
  const source = external ?? request.cookies.get(SOURCE_COOKIE)?.value?.slice(0, 60) ?? null;

  await prisma.pageView.create({
    data: { storeId, productId: store.products[0]?.id ?? null, path, sessionId, source, country: countryFrom(request.headers) },
  });

  const options = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" } as const;
  done.cookies.set(VISITOR_COOKIE, sessionId, { ...options, maxAge: 60 * 60 * 24 * 30 });
  // Garde l'origine de la visite jusqu'à la commande.
  if (external) done.cookies.set(SOURCE_COOKIE, external, { ...options, maxAge: 60 * 60 * 24 * 7 });
  return done;
}
