import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgePercent, BarChart3, BookOpen, Briefcase, Download, FileStack, GraduationCap, LayoutTemplate, Smartphone, Store, Wallet } from "lucide-react";
import { HelpBubble } from "@/components/help-bubble";
import { Logo } from "@/components/logo";
import { LegalLinks } from "@/components/legal-links";
import { getCurrentUser } from "@/lib/auth";
import { formatPercent, getCommissionPercent } from "@/lib/commission";

const categories = [
  { label: "Ebooks & guides", icon: BookOpen },
  { label: "Formations", icon: GraduationCap },
  { label: "Templates", icon: LayoutTemplate },
  { label: "Fichiers & ressources", icon: FileStack },
  { label: "Services & coaching", icon: Briefcase },
];

const creators = [
  { name: "FADENE GONHI YVES DORSEY", photo: "/createurs/fadene-yves-dorsey.jpg" },
  { name: "Ing. NOUBASRA Samuel", photo: "/createurs/noubasra-samuel.jpg" },
];

const steps = [
  { title: "Créez votre boutique", text: "Un nom suffit." },
  { title: "Ajoutez vos produits", text: "Image, prix, fichier." },
  { title: "Partagez et encaissez", text: "La livraison est automatique." },
];

const features = [
  { title: "Clients de tous les pays", icon: Smartphone },
  { title: "Livraison automatique", icon: Download },
  { title: "Retraits sur votre numéro", icon: Wallet },
  { title: "Boutique à votre nom", icon: Store },
  { title: "Codes promo et relances", icon: BadgePercent },
  { title: "Statistiques claires", icon: BarChart3 },
];

const faqs = (commission: string) => [
  { q: "Combien coûte SaDo ?", a: `La boutique est gratuite. SaDo prélève ${commission} sur chaque vente, sans abonnement. Les frais de paiement sont payés par le client.` },
  { q: "D'où mes clients peuvent-ils payer ?", a: "Par Mobile Money dans 19 pays d'Afrique (Cameroun, RDC, Gabon, Guinée, Côte d'Ivoire, Sénégal...) et par carte bancaire dans le reste du monde." },
  { q: "Mes clients doivent-ils créer un compte ?", a: "Non. Ils paient et reçoivent leur produit." },
  { q: "Que puis-je vendre ?", a: "Tout produit numérique légal, et vos services." },
];

export default async function Home() {
  const [user, percent] = await Promise.all([getCurrentUser(), getCommissionPercent()]);
  const cta = user ? { href: "/dashboard", label: "Mon tableau de bord" } : { href: "/register", label: "Créer ma boutique" };

  return (
    <div className="bg-white">
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-6 px-6 py-3">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-semibold text-slate-600 md:flex">
            <a href="#createurs" className="hover:text-ink">Créateurs</a>
            <a href="#comment" className="hover:text-ink">Comment ça marche</a>
            <a href="#fonctionnalites" className="hover:text-ink">Fonctionnalités</a>
            <a href="#faq" className="hover:text-ink">Questions</a>
          </nav>
          <div className="flex items-center gap-2">
            {!user && (
              <Link href="/login" className="hidden px-3 py-2 text-sm font-bold text-slate-700 hover:text-ink sm:block">
                Se connecter
              </Link>
            )}
            <Link href={cta.href} className="btn-primary">
              {cta.label}
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-6 pb-20 pt-12 lg:grid-cols-[1.05fr_.95fr] lg:pt-20">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-4 py-1.5 text-xs font-bold text-brand">
                <span className="h-2 w-2 rounded-full bg-sun" />
                <span className="h-2 w-2 rounded-full bg-flame" />
                Fait au Tchad, pour les créateurs africains
              </span>
              <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-6xl">
                Vendez vos produits digitaux, <span className="text-brand">encaissez par Mobile Money.</span>
              </h1>
              <p className="mt-6 max-w-md text-lg leading-8 text-slate-600">Ebooks, formations, templates, coaching : une boutique, un lien, c&apos;est parti.</p>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link href={cta.href} className="btn-primary px-6 py-3.5 text-base">
                  {cta.label} <ArrowRight size={18} />
                </Link>
              </div>
            </div>

            {/* Les créateurs */}
            <div id="createurs" className="relative mx-auto w-full max-w-lg scroll-mt-28">
              <div className="absolute -right-4 -top-5 h-20 w-20 rounded-2xl bg-flame" />
              <div className="absolute -bottom-5 -left-4 h-16 w-16 rounded-2xl bg-sun" />
              <ul className="relative grid grid-cols-2 gap-4">
                {creators.map((creator, index) => (
                  <li key={creator.name} className={index % 2 ? "mt-10" : "mb-10"}>
                    <figure className="relative h-72 overflow-hidden rounded-3xl bg-brand-100 shadow-xl sm:h-96">
                      <Image src={creator.photo} alt={creator.name} fill priority sizes="(min-width: 640px) 250px, 46vw" className="object-cover object-top" />
                      <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/75 to-transparent px-4 pb-4 pt-14 text-sm font-bold leading-tight text-white sm:text-base">{creator.name}</figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Ce qu'on peut vendre */}
        <section className="border-y border-slate-100 bg-canvas">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3 px-6 py-8">
            {categories.map(({ label, icon: Icon }) => (
              <span key={label} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm">
                <Icon size={16} className="text-brand" /> {label}
              </span>
            ))}
          </div>
        </section>

        {/* Comment ça marche */}
        <section id="comment" className="mx-auto max-w-6xl scroll-mt-24 px-6 py-16 sm:py-20">
          <h2 className="text-center text-3xl font-extrabold tracking-tight sm:text-4xl">Comment ça marche</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {steps.map((step, index) => (
              <div key={step.title} className="card flex items-center gap-4 p-6">
                <span
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-lg font-extrabold ${
                    ["bg-brand text-white", "bg-sun text-ink", "bg-flame text-white"][index]
                  }`}
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-lg font-bold">{step.title}</h3>
                  <p className="text-slate-600">{step.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Fonctionnalités */}
        <section id="fonctionnalites" className="scroll-mt-24 bg-canvas py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="text-center text-3xl font-extrabold tracking-tight sm:text-4xl">Tout est inclus</h2>
            <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
              {features.map(({ title, icon: Icon }) => (
                <div key={title} className="card flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-6">
                  <span className="grid h-11 shrink-0 w-11 place-items-center rounded-xl bg-brand-50 text-brand">
                    <Icon size={21} />
                  </span>
                  <h3 className="text-sm font-bold sm:text-base">{title}</h3>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-6 py-16 sm:py-20">
          <h2 className="text-center text-3xl font-extrabold tracking-tight sm:text-4xl">Questions fréquentes</h2>
          <div className="mt-10 space-y-3">
            {faqs(formatPercent(percent)).map((faq) => (
              <details key={faq.q} className="card group p-5 open:shadow-sm">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold">
                  {faq.q}
                  <span className="text-xl text-brand transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-slate-600">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Appel à l'action */}
        <section className="px-6 pb-24">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-brand px-8 py-16 text-center text-white">
            <div className="absolute left-10 top-10 hidden h-10 w-10 rounded-lg bg-sun sm:block" />
            <div className="absolute bottom-10 right-12 hidden h-14 w-14 rounded-xl bg-flame sm:block" />
            <h2 className="relative text-4xl font-extrabold tracking-tight">Votre savoir vaut de l&apos;or.</h2>
            <Link href={cta.href} className="relative mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 font-bold text-brand hover:bg-brand-50">
              {cta.label} <ArrowRight size={17} />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-100">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 pb-24 pt-8 text-sm text-slate-500 sm:flex-row">
          <Logo />
          <LegalLinks />
          <p>© {new Date().getFullYear()} SaDo · Fait avec fierté au Tchad 🇹🇩</p>
        </div>
      </footer>
      <HelpBubble />
    </div>
  );
}
