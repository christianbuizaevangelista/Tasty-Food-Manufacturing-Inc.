import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tasty Distribution — Peanut Butter Network",
  description:
    "Sistema ng pamamahala ng multi-level distribution network ng Tasty Food Manufacturing Inc.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fil">
      <body className="antialiased">{children}</body>
    </html>
  );
}
