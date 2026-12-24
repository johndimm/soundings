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
  width: "device-width",
  initialScale: 1,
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
            var vv = window.visualViewport;
            if (!vv) return;
            var KEY = 'earprint-text-size';
            var SIZES = [75,87,100,115,130];
            var base;
            try { base = parseInt(localStorage.getItem(KEY)) || 100; } catch(e) { base = 100; }
            var timer;
            vv.addEventListener('resize', function(){
              clearTimeout(timer);
              timer = setTimeout(function(){
                var s = vv.scale;
                if (Math.abs(s - 1) < 0.1) return;
                var raw = Math.round(base * s);
                var best = SIZES.reduce(function(a,b){ return Math.abs(b-raw) < Math.abs(a-raw) ? b : a; });
                if (best === base) {
                  best = s > 1 ? SIZES[Math.min(SIZES.indexOf(base)+1, SIZES.length-1)]
                               : SIZES[Math.max(SIZES.indexOf(base)-1, 0)];
                }
                base = best;
                document.documentElement.style.fontSize = best + '%';
                try { localStorage.setItem(KEY, String(best)); } catch(e) {}
                var m = document.querySelector('meta[name="viewport"]');
                if (m) {
                  m.setAttribute('content','width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no');
                  setTimeout(function(){
                    m.setAttribute('content','width=device-width,initial-scale=1,maximum-scale=5,user-scalable=yes');
                  }, 100);
                }
              }, 400);
            });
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
