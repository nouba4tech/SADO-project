import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";

// Page invisible, affichée dans un cadre par la vitrine, qui signale un événement aux
// outils publicitaires du vendeur (Meta, Google Analytics, TikTok).
// Leurs scripts restent enfermés ici : ils ne voient ni la page d'achat, ni les
// coordonnées du client, ni son lien d'accès secret.

const EVENTS = ["PageView", "ViewContent", "InitiateCheckout", "Purchase"];

const SCRIPT = `(function(d){
  var w = window, product = d.id ? { content_ids: [d.id], content_name: d.name, content_type: "product", value: d.value, currency: "XAF" } : {};
  function load(src) { var s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s); }
  if (d.facebook) {
    var f = w.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
    w._fbq = f; f.push = f; f.loaded = true; f.version = "2.0"; f.queue = []; f.disablePushState = true;
    load("https://connect.facebook.net/en_US/fbevents.js");
    f("set", "autoConfig", false, d.facebook);
    f("init", d.facebook);
    f("track", "PageView");
    if (d.event !== "PageView") f("track", d.event, product, d.ref ? { eventID: d.ref } : undefined);
  }
  if (d.google) {
    w.dataLayer = []; w.gtag = function () { w.dataLayer.push(arguments); };
    load("https://www.googletagmanager.com/gtag/js?id=" + d.google);
    w.gtag("js", new Date());
    w.gtag("config", d.google, { page_location: d.page, page_title: d.name || d.store, page_referrer: "", send_page_view: d.event !== "Purchase" });
    var g = { ViewContent: "view_item", InitiateCheckout: "begin_checkout", Purchase: "purchase" }[d.event];
    if (g) w.gtag("event", g, { currency: "XAF", value: d.value, transaction_id: d.ref || undefined, items: [{ item_id: d.id, item_name: d.name, price: d.value, quantity: 1 }] });
  }
  if (d.tiktok) {
    w.TiktokAnalyticsObject = "ttq";
    var t = w.ttq = []; t.methods = ["page", "track", "identify", "instances", "ready"];
    t.methods.forEach(function (m) { t[m] = function () { t.push([m].concat([].slice.call(arguments))); }; });
    t._i = {}; t._i[d.tiktok] = []; t._i[d.tiktok]._u = "https://analytics.tiktok.com/i18n/pixel/events.js"; t._t = {}; t._t[d.tiktok] = +new Date(); t._o = {}; t._o[d.tiktok] = {};
    load("https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=" + d.tiktok + "&lib=ttq");
    t.page();
    if (d.event !== "PageView") t.track({ ViewContent: "ViewContent", InitiateCheckout: "InitiateCheckout", Purchase: "CompletePayment" }[d.event], product);
  }
})`;

export async function GET(request: Request, { params }: RouteContext<"/api/pixel/[storeId]">) {
  const { storeId } = await params;
  const url = new URL(request.url);
  const param = (key: string, max: number) => (url.searchParams.get(key) ?? "").slice(0, max);
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { name: true, slug: true, facebookPixel: true, googleAnalytics: true, tiktokPixel: true },
  });
  const event = param("e", 20);
  if (!store || !EVENTS.includes(event)) return new Response(null, { status: 404 });

  const product = param("p", 40) ? await prisma.product.findFirst({ where: { id: param("p", 40), storeId }, select: { id: true, name: true, slug: true } }) : null;
  const data = {
    event,
    facebook: store.facebookPixel,
    google: store.googleAnalytics,
    tiktok: store.tiktokPixel,
    store: store.name,
    page: `${url.origin}/s/${store.slug}${product ? `/${product.slug}` : ""}`,
    id: product?.id ?? null,
    name: product?.name ?? null,
    value: Math.max(0, Math.min(50_000_000, Number(param("v", 10)) || 0)),
    ref: param("r", 20).replace(/[^A-Z0-9-]/g, ""),
  };
  const nonce = randomUUID();
  const html = `<!doctype html><meta charset="utf-8"><title>Mesure d'audience</title><script nonce="${nonce}">${SCRIPT}(${JSON.stringify(data).replace(/</g, "\\u003c")})</script>`;
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}' 'strict-dynamic'; connect-src https:; img-src https: data:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`,
    },
  });
}
