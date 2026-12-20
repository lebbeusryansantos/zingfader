import type { Metadata, Viewport } from "next";
import { AudioEngineProvider } from "@/context/AudioEngineContext";
import soundsConfig from "@/data/sounds.json";
import type { EventConfig } from "@/types/audio";
import "./globals.css";

const config = soundsConfig as EventConfig;

export const metadata: Metadata = {
  metadataBase: new URL("https://zingfader.vercel.app"),
  title: config.eventTitle || "ZingFader",
  description:
    config.eventSubtitle ||
    "Live Event Soundboard & Audio Deck — zero-backend soundboard and audio queue player for any live event.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

const THEME_INIT_SCRIPT = `
(function () {
  try {
    var saved = localStorage.getItem("zingfader:theme") || localStorage.getItem("soundboard:theme");
    if (saved === "light") {
      document.documentElement.classList.remove("dark");
    } else {
      document.documentElement.classList.add("dark");
    }
  } catch (e) {
    document.documentElement.classList.add("dark");
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh overflow-x-hidden">
        <AudioEngineProvider config={config}>{children}</AudioEngineProvider>
      </body>
    </html>
  );
}
