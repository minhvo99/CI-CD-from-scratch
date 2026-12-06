import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";
import { LessonSidebar } from "@/components/LessonSidebar";
import { navParts } from "@/lib/lessons";
import "./globals.css";

const sans = Be_Vietnam_Pro({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

const mono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin", "vietnamese"],
});

export const metadata: Metadata = {
  title: { default: "CI/CD từ con số 0", template: "%s · CI/CD từ con số 0" },
  description:
    "Học CI/CD, DevSecOps, Kubernetes và GitOps bằng tiếng Việt — tổng hợp từ hai repo thực chiến CI-CD-Beginner và CI-CD-Kubernetes-GitOps.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfbfa" },
    { media: "(prefers-color-scheme: dark)", color: "#111214" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <a href="#main" className="skip-link">
          Bỏ qua tới nội dung
        </a>
        <header className="topbar">
          <Link href="/" className="brand">
            <span className="brand-mark" aria-hidden="true">
              ⟳
            </span>
            CI/CD từ con số 0
          </Link>
          <a className="topbar-link" href="https://github.com/minhvo99/CI-CD-from-scratch" translate="no">
            GitHub
          </a>
        </header>
        <div className="shell">
          <LessonSidebar parts={navParts} />
          <main id="main" className="main">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
