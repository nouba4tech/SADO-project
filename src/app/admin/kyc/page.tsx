import Link from "next/link";
import { ChevronRight, IdCard } from "lucide-react";
import { Badge, EmptyState, FilterTabs, PAGE_SIZE, PageHeader, Pagination, pageNumber } from "@/components/dashboard-ui";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { FACE_LABELS, kycDocument } from "@/lib/kyc-fields";
import { prisma } from "@/lib/prisma";

const TABS = [
  { key: "PENDING", label: "À vérifier" },
  { key: "APPROVED", label: "Validées" },
  { key: "REJECTED", label: "Refusées" },
] as const;

export default async function AdminKycPage({ searchParams }: PageProps<"/admin/kyc">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = TABS.find((t) => t.key === sp.status)?.key ?? "PENDING";
  const page = pageNumber(sp.page);
  const [count, list] = await Promise.all([
    prisma.kyc.count({ where: { status } }),
    prisma.kyc.findMany({
      where: { status },
      orderBy: { submittedAt: status === "PENDING" ? "asc" : "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { id: true, fullName: true, document: true, country: true, submittedAt: true, faceCheck: true, autoApproved: true, autoRejected: true, user: { select: { email: true } } },
    }),
  ]);
  return (
    <div>
      <PageHeader title="Identités">
        <FilterTabs active={status} tabs={TABS.map((t) => ({ ...t, href: `/admin/kyc?status=${t.key}` }))} />
      </PageHeader>
      {list.length === 0 ? (
        <EmptyState icon={IdCard} title="Aucun dossier" />
      ) : (
        <ul className="card mt-6 divide-y divide-slate-100 overflow-hidden text-sm">
          {list.map((k) => (
            <li key={k.id}>
              <Link href={`/admin/kyc/${k.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-slate-50">
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{k.fullName}</span>
                  <span className="block truncate text-slate-500">
                    {kycDocument(k.document)?.label} · {k.country} · {k.user.email}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {formatDateTime(k.submittedAt)}
                    {k.faceCheck && (
                      <span className={`ml-2 font-semibold ${k.faceCheck === "MATCH" ? "text-emerald-700" : k.faceCheck === "MISMATCH" ? "text-flame" : "text-amber-700"}`}>
                        Visage : {FACE_LABELS[k.faceCheck] ?? k.faceCheck}
                      </span>
                    )}
                    {k.autoApproved && <span className="ml-2 font-semibold text-brand">validée automatiquement</span>}
                    {k.autoRejected && <span className="ml-2 font-semibold text-brand">refusée automatiquement</span>}
                  </span>
                </span>
                <Badge tone={status === "PENDING" ? "amber" : status === "APPROVED" ? "green" : "red"}>{TABS.find((t) => t.key === status)!.label}</Badge>
                <ChevronRight size={18} className="text-slate-400" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination base="/admin/kyc" params={{ status }} page={page} total={count} />
    </div>
  );
}
