import Link from "next/link";
import {
  ArrowRight,
  BadgePercent,
  BarChart3,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Download,
  FileStack,
  GraduationCap,
  LayoutTemplate,
  Send,
  ShieldCheck,
  Smartphone,
  Store,
  Wallet,
} from "lucide-react";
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

const steps = [
  { title: "Créez votre boutique", text: "Un nom, une couleur, votre WhatsApp : votre boutique a sa propre adresse en deux minutes." },
  { title: "Ajoutez vos produits", text: "Image, prix, description et fichier à livrer. Publiez quand vous êtes prêt." },
  { title: "Partagez et encaissez", text: "Partagez le lien sur WhatsApp, Facebook ou TikTok. Vos clients paient, ils reçoivent leur fichier tout de suite." },
];

const features = [
  { title: "Paiement Mobile Money", text: "Airtel Money et Moov Money, en FCFA.", icon: Smartphone },
  { title: "Livraison automatique", text: "Le client reçoit son lien de téléchargement sécurisé dès le paiement.", icon: Download },
  { title: "Retraits rapides", text: "Retirez vos gains vers votre numéro Mobile Money.", icon: Wallet },
  { title: "Votre boutique", text: "Votre nom, votre couleur, vos produits, une adresse à partager.", icon: Store },
  { title: "Codes promo & relances", text: "Boostez vos ventes et récupérez les paniers abandonnés.", icon: BadgePercent },
  { title: "Statistiques claires", text: "Visites, ventes, clients : vous savez ce qui marche.", icon: BarChart3 },
];

const faqs = (commission: string) => [
  { q: "Combien coûte SADO ?", a: `L'inscription et la boutique sont gratuites. SADO prélève ${commission} sur chaque vente, rien d'autre : pas d'abonnement, pas de frais cachés.` },
  { q: "Mes clients doivent-ils créer un compte ?", a: "Non. Ils renseignent leur nom, e-mail et téléphone, paient, et reçoivent leur produit." },
  { q: "Puis-je vendre en dehors du Tchad ?", a: "Oui. Votre boutique est accessible partout ; les paiements se font en FCFA." },
  { q: "Que puis-je vendre ?", a: "Tout produit numérique légal (ebooks, formations, templates, fichiers) et vos services." },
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
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-6 pb-20 pt-16 lg:grid-cols-[1.1fr_.9fr] lg:pt-24">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-4 py-1.5 text-xs font-bold text-brand">
                <span className="h-2 w-2 rounded-full bg-sun" />
                <span className="h-2 w-2 rounded-full bg-flame" />
                Fait au Tchad, pour les créateurs africains
              </span>
              <h1 className="mt-6 text-5xl font-extrabold leading-[1.05] tracking-tight text-ink sm:text-6xl">
                Vendez vos produits digitaux, <span className="text-brand">encaissez par Mobile Money.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
                Ebooks, formations, templates ou services : créez votre boutique en ligne, partagez votre lien, et SADO
                s&apos;occupe du paiement et de la livraison.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link href={cta.href} className="btn-primary px-6 py-3.5 text-base">
                  {cta.label} <ArrowRight size={18} />
                </Link>
                <a href="#comment" className="btn-outline px-6 py-3.5 text-base">
                  Voir comment ça marche
                </a>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-slate-500">
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-brand" /> Inscription gratuite</li>
                <li className="flex items-center gap-2"><ShieldCheck size={16} className="text-brand" /> Paiements sécurisés</li>
                <li className="flex items-center gap-2"><Download size={16} className="text-brand" /> Livraison instantanée</li>
              </ul>
            </div>

            {/* Illustration : une boutique et une vente */}
            <div className="relative mx-auto w-full max-w-md">
              <div className="absolute -right-6 -top-6 h-20 w-20 rounded-2xl bg-flame" />
              <div className="absolute -right-16 top-12 h-12 w-12 rounded-xl bg-sun" />
              <div className="relative rounded-[28px] bg-brand p-5 shadow-2xl shadow-brand/30">
                <div className="rounded-2xl bg-white p-4">
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-xs font-bold text-white">MF</span>
                    <div>
                      <p className="text-sm font-bold">Mahamat Formations</p>
                      <p className="text-xs text-slate-500">sado.td/s/mahamat-formations</p>
                    </div>
                  </div>
                  <div className="mt-4 grid h-40 place-items-center rounded-xl bg-gradient-to-br from-brand-700 to-brand-500 text-white">
                    <div className="text-center">
                      <GraduationCap size={34} className="mx-auto" />
                      <p className="mt-2 text-lg font-extrabold">Formation Excel</p>
                      <p className="text-xs text-white/80">De zéro à autonome</p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <div>
                      <p className="text-xs text-slate-400 line-through">10 000 FCFA</p>
                      <p className="text-lg font-extrabold text-brand">7 500 FCFA</p>
                    </div>
                    <span className="rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white">Acheter</span>
                  </div>
                </div>
              </div>
              <div className="absolute -bottom-14 -left-6 flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-xl">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                  <Wallet size={20} />
                </span>
                <div>
                  <p className="text-xs text-slate-500">Nouvelle vente · Airtel Money</p>
                  <p className="font-extrabold">+7 500 FCFA</p>
                </div>
              </div>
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
        <section id="comment" className="mx-auto max-w-6xl scroll-mt-24 px-6 py-24">
          <p className="text-sm font-bold uppercase tracking-widest text-brand">Comment ça marche</p>
          <h2 className="mt-3 max-w-2xl text-4xl font-extrabold tracking-tight">Trois étapes pour faire votre première vente</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((step, index) => (
              <div key={step.title} className="card p-7">
                <span
                  className={`grid h-11 w-11 place-items-center rounded-xl text-lg font-extrabold ${
                    ["bg-brand text-white", "bg-sun text-ink", "bg-flame text-white"][index]
                  }`}
                >
                  {index + 1}
                </span>
                <h3 className="mt-5 text-lg font-bold">{step.title}</h3>
                <p className="mt-2 leading-relaxed text-slate-600">{step.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Fonctionnalités */}
        <section id="fonctionnalites" className="scroll-mt-24 bg-canvas py-24">
          <div className="mx-auto max-w-6xl px-6">
            <p className="text-sm font-bold uppercase tracking-widest text-brand">Fonctionnalités</p>
            <h2 className="mt-3 max-w-2xl text-4xl font-extrabold tracking-tight">Tout ce qu&apos;il faut pour vendre en ligne</h2>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ title, text, icon: Icon }) => (
                <div key={title} className="card p-6">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand">
                    <Icon size={21} />
                  </span>
                  <h3 className="mt-4 font-bold">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-6 py-24">
          <h2 className="text-center text-4xl font-extrabold tracking-tight">Questions fréquentes</h2>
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
            <div className="absolute left-10 top-10 h-10 w-10 rounded-lg bg-sun" />
            <div className="absolute bottom-10 right-12 h-14 w-14 rounded-xl bg-flame" />
            <h2 className="relative text-4xl font-extrabold tracking-tight">Votre savoir vaut de l&apos;or.</h2>
            <p className="relative mx-auto mt-4 max-w-xl text-lg text-white/85">
              Rejoignez les créateurs qui vendent déjà leurs produits digitaux avec SADO.
            </p>
            <Link href={cta.href} className="relative mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 font-bold text-brand hover:bg-brand-50">
              {cta.label} <Send size={17} />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-100">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-slate-500 sm:flex-row">
          <Logo />
          <LegalLinks />
          <p>© {new Date().getFullYear()} SADO · Fait avec fierté au Tchad 🇹🇩</p>
        </div>
      </footer>
    </div>
  );
}
