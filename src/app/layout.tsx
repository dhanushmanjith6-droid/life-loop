import type { Metadata, Viewport } from "next";
import { MotionProvider } from "@/components/providers/MotionProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "LIFELOOP — Explore Your Possibilities. Design Your Future.",
    template: "%s | LIFELOOP",
  },
  description:
    "AI-powered personal life simulator. Model future scenarios, compare trade-offs with transparent scoring, visualize multi-year timelines, and run real-world life experiments.",
};

export const viewport: Viewport = {
  themeColor: "#040714",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <meta name="color-scheme" content="dark" />
      </head>
      <body className="ll-bg-cosmos text-slate-50 antialiased selection:bg-purple-500/40 selection:text-cyan-100">
        <a
          href="#main-content"
          className="visually-hidden fixed top-3 left-3 z-50 rounded-lg bg-cyan-400 px-4 py-2 font-semibold text-slate-950 shadow-lg"
        >
          Skip to main content
        </a>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
