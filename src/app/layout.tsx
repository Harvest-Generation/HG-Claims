import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Bricolage_Grotesque, Inter } from "next/font/google";
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const headings = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-heading", display: "swap" });
export const dynamic = "force-dynamic";
import { AuthProvider } from "@/lib/auth/context";
import { TopProgressBar } from "@/components/layout/TopProgressBar";
import { WorkspaceFeedback } from "@/components/layout/WorkspaceFeedback";

const name = "Harvest Generation Claims";
const description = "Submit, approve and pay expense claims.";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  ),
  title: name,
  description,
  applicationName: name,
  openGraph: { title: name, description, siteName: name, type: "website" },
  twitter: { card: "summary_large_image", title: name, description },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFFDFB",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${headings.variable} font-sans`}>
        <AuthProvider>
          <TopProgressBar />
          <WorkspaceFeedback />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}


