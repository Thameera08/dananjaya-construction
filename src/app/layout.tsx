import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/toaster";
import { ConfirmProvider } from "@/components/confirm-dialog";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Dananjaya Construction", template: "%s · Dananjaya Construction" },
  description: "Construction & interior fit-out quotation, budgeting, invoicing and project P&L.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full">
        <Toaster>
          <ConfirmProvider>{children}</ConfirmProvider>
        </Toaster>
      </body>
    </html>
  );
}
