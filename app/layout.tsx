import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Local SEO Lead Finder",
  description:
    "Find established local businesses ranking below page 1 with clear SEO opportunities.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">
        <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-10">
          <header className="mb-10 flex items-center justify-between">
            <a href="/" className="text-lg font-semibold tracking-tight text-ink-900">
              Local SEO Lead Finder
            </a>
            <span className="text-xs uppercase tracking-wider text-ink-400">
              v0.1
            </span>
          </header>
          <main className="flex-1">{children}</main>
          <footer className="mt-12 text-xs text-ink-400">
            Scan pages 2–5 · Score opportunity · Ship 5 leads.
          </footer>
        </div>
      </body>
    </html>
  );
}
