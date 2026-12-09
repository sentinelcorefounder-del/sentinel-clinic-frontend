import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import CurrentUserBar from "@/components/CurrentUserBar";
import AuthGate from "@/components/AuthGate";

// Next.js bundles the same Latin Geist families with its developer overlay.
const geistSans = localFont({
  src: "../node_modules/next/dist/next-devtools/server/font/geist-latin.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
});

const geistMono = localFont({
  src: "../node_modules/next/dist/next-devtools/server/font/geist-mono-latin.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sentinel Portal",
  description: "Sentinel diabetic eye screening portal",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-slate-50 text-slate-950">
        <AuthGate>
          <CurrentUserBar />
          <div className="min-h-[calc(100vh-88px)]">{children}</div>
        </AuthGate>
      </body>
    </html>
  );
}
