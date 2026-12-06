import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cortex — AI Second Brain & Knowledge Graph",
  description:
    "Lightweight Notion-style block notes with [[WikiLinks]], Knowledge Graph, and Hybrid RAG.",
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
