import "server-only";
import { appUrl } from "./app-url";
import { sendEmail } from "./email";
import { formatFCFA } from "./format";
import { prisma } from "./prisma";
import type { WebhookEvent } from "./webhook-events";
import { dispatchWebhooks } from "./webhooks";

// Ce qui part vers l'extérieur quand une commande change d'état.

function loadOrder(orderId: string) {
  return prisma.order.findUnique({
    where: { id: orderId },
    include: {
      customer: true,
      items: { select: { productId: true, productName: true, unitPrice: true } },
      store: { select: { id: true, name: true, color: true, contactEmail: true, owner: { select: { name: true, email: true } } } },
    },
  });
}

type LoadedOrder = NonNullable<Awaited<ReturnType<typeof loadOrder>>>;

const productNames = (order: LoadedOrder) => order.items.map((i) => i.productName).join(", ");

export async function sendOrderWebhooks(order: LoadedOrder, event: WebhookEvent) {
  await dispatchWebhooks(order.storeId, event, order.items.map((i) => i.productId), {
    reference: order.reference,
    status: order.status,
    test: order.test,
    currency: order.currency,
    subtotal: order.subtotal,
    discount: order.discount,
    total: order.total,
    sellerAmount: order.sellerAmount,
    paymentMethod: order.paymentProvider,
    source: order.source,
    createdAt: order.createdAt,
    paidAt: order.paidAt,
    customer: {
      firstName: order.customer.firstName,
      lastName: order.customer.lastName,
      email: order.customer.email,
      phone: order.customer.phone,
      country: order.customer.country,
    },
    products: order.items.map((i) => ({ id: i.productId, name: i.productName, price: i.unitPrice })),
  });
}

export async function sendAccessEmail(order: LoadedOrder) {
  return sendEmail({
    to: order.customer.email,
    subject: `Votre achat : ${productNames(order)}`,
    heading: `Merci ${order.customer.firstName} !`,
    lines: [
      `Votre commande ${order.reference} chez ${order.store.name} est confirmée${order.total > 0 ? ` (${formatFCFA(order.total + order.paymentFee)})` : ""}.`,
      "Le bouton ci-dessous ouvre votre page d'accès. Gardez cet e-mail : le lien reste valable.",
    ],
    action: { label: "Accéder à mon achat", url: `${appUrl()}/access/${order.accessToken}` },
    replyTo: order.store.contactEmail,
    color: order.store.color,
  });
}

export async function sendRecoveryEmail(order: LoadedOrder) {
  return sendEmail({
    to: order.customer.email,
    subject: `Votre commande vous attend : ${productNames(order)}`,
    heading: order.status === "FAILED" ? "Votre paiement n'a pas abouti" : "Votre commande vous attend",
    lines: [
      `Bonjour ${order.customer.firstName},`,
      `Vous avez commencé une commande chez ${order.store.name} : ${productNames(order)} (${formatFCFA(order.total)}).`,
      "Vous pouvez la terminer en un clic, sans ressaisir vos informations.",
    ],
    action: { label: "Terminer ma commande", url: `${appUrl()}/pay/${order.accessToken}` },
    replyTo: order.store.contactEmail,
    color: order.store.color,
  });
}

export async function notifyOrderCompleted(orderId: string) {
  const order = await loadOrder(orderId);
  if (!order) return;
  await Promise.all([
    sendAccessEmail(order),
    sendEmail({
      to: order.store.owner.email,
      subject: `${order.test ? "[Test] " : ""}Nouvelle vente : ${productNames(order)}`,
      heading: order.total > 0 ? `+${formatFCFA(order.sellerAmount)}` : "Nouvelle commande gratuite",
      lines: [
        `${order.customer.firstName} ${order.customer.lastName} vient d'obtenir ${productNames(order)} sur ${order.store.name}.`,
        `Contact : ${order.customer.phone}, ${order.customer.email}.`,
      ],
      action: { label: "Voir la vente", url: `${appUrl()}/dashboard/${order.storeId}/sales/${order.id}` },
    }),
    sendOrderWebhooks(order, "sale.completed"),
  ]);
}

export async function notifyOrderFailed(orderId: string) {
  const order = await loadOrder(orderId);
  if (order) await sendOrderWebhooks(order, "payment.failed");
}

export { loadOrder };
