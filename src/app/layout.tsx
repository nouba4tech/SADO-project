import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { connection } from "next/server";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "SADO — Vendez vos produits digitaux",
    template: "%s · SADO",
  },
  description:
    "SADO, la plateforme tchadienne pour vendre ebooks, formations, templates et services en ligne, payés par Mobile Money.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Rendu à chaque requête : le jeton de sécurité des scripts (src/proxy.ts) est unique.
  await connection();
  return (
    <html lang="fr" className={`${jakarta.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
