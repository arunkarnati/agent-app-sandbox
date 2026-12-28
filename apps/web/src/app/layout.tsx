import type { Metadata } from "next";
import { Suspense } from "react";
import "@copilotkit/react-core/v2/styles.css";
import { AppShell } from "@/components/navigation/AppShell";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Agent Stack Sandbox",
  description: "A local playground for agent and UI integration patterns.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="h-dvh overflow-hidden">
        <Suspense
          fallback={
            <div className="p-6 text-sm text-slate-600">Loading agent playground…</div>
          }
        >
          <Providers>
            <AppShell>{children}</AppShell>
          </Providers>
        </Suspense>
      </body>
    </html>
  );
}
