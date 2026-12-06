import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cortex — AI Second Brain & Knowledge Graph",
  description:
    "Lightweight Notion-style block notes with Kanban databases, [[WikiLinks]], Knowledge Graph, Flashcards, and Hybrid RAG.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen text-slate-50 antialiased selection:bg-sky-400/30">
        {children}
      </body>
    </html>
  );
}
