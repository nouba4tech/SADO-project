import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Copie des données personnelles du compte (droit d'accès).
export async function GET() {
  const { id } = await requireUser();
  const data = await prisma.user.findUniqueOrThrow({
    where: { id },
    select: {
      name: true, email: true, phone: true, createdAt: true, emailVerifiedAt: true, twoFactor: true,
      sessions: { select: { device: true, ip: true, createdAt: true, lastSeenAt: true } },
      securityEvents: { select: { type: true, detail: true, device: true, ip: true, createdAt: true } },
      kyc: { select: { status: true, document: true, country: true, fullName: true, birthDate: true, expiresOn: true, submittedAt: true, reviewedAt: true } },
      memberships: { select: { createdAt: true, store: { select: { name: true } } } },
      stores: {
        select: {
          name: true, slug: true, description: true, contactEmail: true, contactPhone: true, whatsapp: true, facebook: true, instagram: true, tiktok: true, linkedin: true, createdAt: true,
          payoutMethod: { select: { country: true, provider: true, phone: true } },
          products: { select: { name: true, description: true, price: true, status: true, createdAt: true } },
          transactions: { select: { type: true, status: true, amount: true, description: true, createdAt: true } },
        },
      },
    },
  });
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="mes-donnees-sado.json"', "Cache-Control": "private, no-store" },
  });
}
