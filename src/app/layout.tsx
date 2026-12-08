import type { Metadata } from "next";
import Link from "next/link";
import { hasClaude, isMock } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hard to reach",
  description: "Find who you know that knows them, and ask for the intro in one click.",
};

function ModeBadges() {
  const badges = [isMock() && "fictional network, sends simulated", !hasClaude() && "template drafts"].filter(
    Boolean,
  ) as string[];
  if (!badges.length) return null;
  return (
    <span className="flex gap-1.5">
      {isMock() && <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">mock mode</span>}
      {badges.map((b) => (
        <span key={b} className="rounded bg-neutral-800 px-1.5 py-0.5 text-[11px] text-neutral-400">
          {b}
        </span>
      ))}
    </span>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <header className="flex items-center gap-6 border-b border-neutral-800 px-5 py-2.5 text-sm">
          <Link href="/" className="font-semibold tracking-tight text-neutral-100">
            Hard to reach
          </Link>
          <nav className="flex gap-4 text-neutral-400">
            <Link href="/" className="hover:text-neutral-100">Targets</Link>
            <Link href="/settings" className="hover:text-neutral-100">How I write</Link>
          </nav>
          <div className="ml-auto">
            <ModeBadges />
          </div>
        </header>
        <main className="mx-auto max-w-3xl px-5 py-6">{children}</main>
      </body>
    </html>
  );
}
