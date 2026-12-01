import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SessionProvider } from "@/components/providers/session-provider";
import { ToastProvider } from "@/components/ui/toast";
import { PwaProvider } from "@/components/pwa/pwa-provider";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#006837",
};

export const metadata: Metadata = {
  title: "Rupeeapex HRMS | Enterprise Workforce Management",
  description: "Enterprise HR & Multi-Branch Management Portal for Rupeeapex (Groups Of Companies)",
  applicationName: "Rupeeapex HRMS",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Rupeeapex",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
      { url: "/brand/rupeeapex-logo.png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col bg-[#F7F8FA] text-[#111827] font-sans">
        <SessionProvider>
          <PwaProvider>
            <ToastProvider>{children}</ToastProvider>
          </PwaProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
