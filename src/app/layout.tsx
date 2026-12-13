import type { Metadata, Viewport } from "next";
import "@fontsource/saira-condensed/500.css";
import "@fontsource/saira-condensed/700.css";
import "@fontsource/saira-condensed/800.css";
import "@fontsource/public-sans/400.css";
import "@fontsource/public-sans/500.css";
import "@fontsource/public-sans/600.css";
import "@fontsource/public-sans/700.css";
import { AuthProvider } from "@/components/AuthProvider";
import { EnvBar } from "@/components/EnvBar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Durand Method",
  description: "Tennis fitness by Sébastien Durand",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Durand Method", statusBarStyle: "black-translucent" },
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
};

export const viewport: Viewport = { themeColor: "#1d2b44", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <EnvBar />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
