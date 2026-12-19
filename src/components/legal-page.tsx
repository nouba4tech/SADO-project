import type { ReactNode } from "react";
import type { LegalInfo } from "@/lib/legal-fields";

// Mise en page commune des textes légaux.

export type LegalSection = { title: string; body: ReactNode[] };

export const companyName = (info: LegalInfo) => info.company || "SaDo";

export function Contact({ info }: { info: LegalInfo }) {
  if (!info.email && !info.phone) return <>en écrivant à l&apos;équipe SaDo</>;
  return (
    <>
      {info.email && <>par e-mail à <a href={`mailto:${info.email}`} className="font-semibold text-brand underline">{info.email}</a></>}
      {info.email && info.phone && " ou "}
      {info.phone && <>par téléphone au {info.phone}</>}
    </>
  );
}

export function LegalPage({ title, intro, updated, sections }: { title: string; intro: ReactNode; updated: string; sections: LegalSection[] }) {
  return (
    <article>
      <h1 className="text-4xl font-extrabold tracking-tight">{title}</h1>
      <p className="mt-3 text-sm text-slate-500">Dernière mise à jour : {updated}</p>
      <p className="mt-6 leading-relaxed text-slate-700">{intro}</p>
      {sections.map((section, index) => (
        <section key={section.title} className="mt-9">
          <h2 className="text-xl font-bold">{index + 1}. {section.title}</h2>
          {section.body.map((paragraph, i) => (
            <p key={i} className="mt-3 leading-relaxed text-slate-700">{paragraph}</p>
          ))}
        </section>
      ))}
    </article>
  );
}
