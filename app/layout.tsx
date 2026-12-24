import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import PersistentPlayerHost from "./(earprint)/PersistentPlayerHost";
import { isYoutubeResolveTestServerEnabled } from "@/app/lib/youtubeResolveTestEnv";
import { YOUTUBE_MODE_COOKIE } from "@/app/api/auth/youtube/route";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Soundings",
  description: "Music discovery that learns your taste",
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
  width: 640,
  maximumScale: 5,
  userScalable: true,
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
  const youtubeResolveTestFromServer = isYoutubeResolveTestServerEnabled();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased bg-zinc-950`}
    >
      <body className="min-h-full flex flex-col bg-zinc-950">
        <script dangerouslySetInnerHTML={{ __html: `
          (function(){
            function setVP(){
              var w = window.innerWidth > window.innerHeight ? 1080 : 640;
              var m = document.querySelector('meta[name="viewport"]');
              if(m) m.setAttribute('content','width='+w+',maximum-scale=5,user-scalable=yes');
            }
            setVP();
            window.addEventListener('orientationchange', function(){ setTimeout(setVP, 100) });
            window.matchMedia('(orientation: portrait)').addEventListener('change', setVP);
          })();
        `}} />
        <PersistentPlayerHost
          accessToken={accessToken}
          youtubeResolveTestFromServer={youtubeResolveTestFromServer}
          youtubeModeFromCookie={youtubeModeFromCookie}
        >
          {children}
        </PersistentPlayerHost>
        <footer className="w-full border-t border-zinc-800 py-4 text-center text-xs text-zinc-500">
          <a href="https://johndimm.org" style={{ color: 'inherit', textDecoration: 'none' }}>© 2027 John Dimm</a>
        </footer>
      </body>
    </html>
  );
}
