import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "SaDo — Vendez vos produits digitaux",
    template: "%s · SaDo",
  },
  description:
    "SaDo, la plateforme tchadienne pour vendre ebooks, formations, templates et services en ligne, payés par Mobile Money.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Jeton de sécurité des scripts, unique à chaque requête (src/proxy.ts).
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="fr" className={`${jakarta.variable} h-full antialiased`}>
      <head>
        {/* Chargé avant tout le reste, pour les anciens téléphones. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/compat.js" nonce={nonce} suppressHydrationWarning />
      </head>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
