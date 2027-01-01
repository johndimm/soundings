import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { cookies, headers } from "next/headers";
import "./globals.css";
import PersistentPlayerHost from "./(earprint)/PersistentPlayerHost";
import PinchTextSize from "./components/PinchTextSize";
import SiteFooter from "./components/SiteFooter";
import { LanguageProvider } from "./components/Language";
import { LANG_COOKIE, langFor } from "./lib/lang";
import { loadWords } from "./lib/words";
import { YOUTUBE_MODE_COOKIE } from "@/app/api/auth/youtube/route";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const DESCRIPTION = "Wander through a century of music. Pick an area and let it play. Hit Next when you're bored. When something catches your ear, see what's near it and who's behind it.";

export const metadata: Metadata = {
  metadataBase: new URL("https://soundings.johndimm.org"),
  title: "Soundings",
  description: DESCRIPTION,
  openGraph: { title: "Soundings: wander through a century of music", description: "Pick an area and let it play. Hit Next when you're bored. When something catches your ear, see what's near it and who's behind it.", siteName: "Soundings", type: "website" },
  icons: {
    icon: [{ url: "/icon.png", type: "image/png", sizes: "512x512" }],
    apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "180x180" }],
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Soundings",
    statusBarStyle: "black-translucent",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  // Pinching resizes the text instead (PinchTextSize). A browser zoom started on an embedded
  // video or map would otherwise leave the page stuck enlarged.
  maximumScale: 1,
  themeColor: "#09090b",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("spotify_access_token")?.value ?? "";
  // YouTube is the default mode. Only use Spotify when the user has a Spotify session
  // AND has not explicitly chosen YouTube mode.
  const youtubeModeFromCookie =
    !accessToken || cookieStore.get(YOUTUBE_MODE_COOKIE)?.value === "1";

  const lang = langFor(cookieStore.get(LANG_COOKIE)?.value, (await headers()).get("accept-language"));

  return (
    <html
      lang={lang}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased bg-zinc-950`}
    >
      <body className="min-h-full flex flex-col bg-zinc-950">
        <LanguageProvider first={lang} firstWords={await loadWords(lang)}>
        <PinchTextSize />
        <PersistentPlayerHost
          accessToken={accessToken}
          youtubeModeFromCookie={youtubeModeFromCookie}
        >
          {children}
        </PersistentPlayerHost>
        <SiteFooter />
        </LanguageProvider>
      </body>
    </html>
  );
}
