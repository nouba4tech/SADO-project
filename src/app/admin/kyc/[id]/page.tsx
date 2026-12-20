import { notFound } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { PageHeader } from "@/components/dashboard-ui";
import { requireAdmin } from "@/lib/auth";
import { decrypt } from "@/lib/crypto";
import { formatDateTime } from "@/lib/format";
import { kycDocument } from "@/lib/kyc-fields";
import { prisma } from "@/lib/prisma";
import { approveKyc } from "../../actions";
import { RejectKycForm } from "../../forms";

const day = (date: Date) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" }).format(date);

export default async function AdminKycDetailPage({ params }: PageProps<"/admin/kyc/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const kyc = await prisma.kyc.findUnique({
    where: { id },
    include: { files: { select: { kind: true } }, user: { select: { id: true, name: true, email: true, stores: { select: { name: true, payoutMethod: { select: { phone: true } } } } } } },
  });
  if (!kyc) notFound();
  const twins = await prisma.kyc.findMany({ where: { numberHash: kyc.numberHash, NOT: { id } }, select: { user: { select: { email: true } } } });
  const labels = { FRONT: "Recto", BACK: "Verso", SELFIE: "Selfie", GESTURE: `Geste demandé : ${kyc.gesture}` };
  const order = ["FRONT", "BACK", "SELFIE", "GESTURE"] as const;

  return (
    <div>
      <PageHeader title={kyc.fullName} description={`Envoyé le ${formatDateTime(kyc.submittedAt)}`} back={{ href: "/admin/kyc", label: "Identités" }} />
      {twins.length > 0 && (
        <p role="alert" className="mt-6 rounded-xl border border-flame/20 bg-flame-50 px-4 py-3 text-sm font-medium text-flame">
          Attention : ce document est déjà utilisé par {twins.map((t) => t.user.email).join(", ")}.
        </p>
      )}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {order.filter((kind) => kyc.files.some((f) => f.kind === kind)).map((kind) => (
          <figure key={kind} className="card overflow-hidden">
            <a href={`/admin/kyc/${id}/${kind}`} target="_blank" rel="noopener noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element -- photo privée, jamais mise en cache par l'optimiseur */}
              <img src={`/admin/kyc/${id}/${kind}`} alt={labels[kind]} className="h-72 w-full bg-slate-100 object-contain" />
            </a>
            <figcaption className="px-4 py-3 text-sm font-bold">{labels[kind]}</figcaption>
          </figure>
        ))}
      </div>
      {kyc.files.length === 0 && <p className="mt-6 text-sm text-slate-500">Photos effacées.</p>}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="mb-3 text-lg font-bold">À comparer</h2>
          <dl className="divide-y divide-slate-100 text-sm">
            {[
              ["Pièce", `${kycDocument(kyc.document)?.label} · ${kyc.country}`],
              ["Numéro", decrypt(kyc.number) ?? "Illisible"],
              ["Nom sur la pièce", kyc.fullName],
              ["Naissance", day(kyc.birthDate)],
              ["Expiration", day(kyc.expiresOn)],
              ["Compte SaDo", `${kyc.user.name} · ${kyc.user.email}`],
              ["Boutiques", kyc.user.stores.map((s) => s.name + (s.payoutMethod ? ` (${s.payoutMethod.phone})` : "")).join(", ") || "Aucune"],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-2.5">
                <dt className="text-slate-500">{label}</dt>
                <dd className="break-words text-right font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="card space-y-5 p-6">
          <h2 className="text-lg font-bold">Décision</h2>
          {kyc.status === "PENDING" ? (
            <>
              <p className="text-sm text-slate-600">Même visage partout, geste respecté, informations identiques à la pièce ?</p>
              <ActionButton action={approveKyc.bind(null, id)} className="btn-primary">Valider l&apos;identité</ActionButton>
            </>
          ) : (
            <p className="text-sm font-semibold">
              {kyc.status === "APPROVED" ? "Validée" : `Refusée : ${kyc.reason}`}
              {kyc.reviewedAt && ` · ${formatDateTime(kyc.reviewedAt)}`}
            </p>
          )}
          {kyc.status !== "REJECTED" && <RejectKycForm id={id} />}
        </section>
      </div>
    </div>
  );
}
