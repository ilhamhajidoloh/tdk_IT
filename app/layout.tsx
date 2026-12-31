import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Inter, Sarabun, Noto_Naskh_Arabic, Noto_Sans_Arabic, Noto_Serif_Thai, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import "./theme.css";
import { Providers } from "./providers";
import InstallPrompt from "./components/InstallPrompt";
import { ToastProvider } from "./components/ToastProvider";
import { CommandPalette } from "./components/CommandPalette";
import SchoolDocumentMeta from "./components/SchoolDocumentMeta";
import AppFooter from "./components/AppFooter";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const sarabun = Sarabun({
  variable: "--font-sarabun",
  subsets: ["thai"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

const arabic = Noto_Naskh_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic"],
  display: "swap",
});

const arabicSans = Noto_Sans_Arabic({
  variable: "--font-arabic-sans",
  subsets: ["arabic"],
  display: "swap",
});

const serifThai = Noto_Serif_Thai({
  variable: "--font-noto-serif-thai",
  subsets: ["thai", "latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "TDK IT",
  description: "ระบบจัดการโรงเรียน TDK IT",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/tdk-it-logo.svg",
    shortcut: "/tdk-it-logo.svg",
    apple: "/tdk-it-logo.svg",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0d3b2f" },
    { media: "(prefers-color-scheme: dark)", color: "#0d3b2f" },
  ],
};

// Applies the saved/preferred theme before first paint to avoid a flash.
const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.setAttribute('data-theme',t);if(t==='dark'){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){document.documentElement.setAttribute('data-theme','light');}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      data-theme="light"
      data-role="public"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${sarabun.variable} ${arabic.variable} ${arabicSans.variable} ${serifThai.variable} ${plusJakarta.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground selection:bg-primary selection:text-primary-foreground antialiased">
        <Providers>
          {children}
          <AppFooter />
          <Suspense fallback={null}>
            <SchoolDocumentMeta />
          </Suspense>
          <InstallPrompt />
          <ToastProvider />
          <CommandPalette />
        </Providers>
      </body>
    </html>
  );
}
