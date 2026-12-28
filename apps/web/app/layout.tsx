import type { Metadata, Viewport } from "next";
import "./globals.css";
import NatureShell from "@/components/nature/NatureShell";
import PwaControls from "@/components/PwaControls";

export const metadata: Metadata = {
  title: "Jamat Uttara Model | Organizational Management",
  description: "Private organizational administration, authorized access only.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {capable:true,title:"Jamat Uttara Model",statusBarStyle:"black-translucent"},
  applicationName: "Jamat Uttara Model",
  icons: {icon:[{url:"/brand/icon-32.png",sizes:"32x32",type:"image/png"},{url:"/brand/icon-192.png",sizes:"192x192",type:"image/png"}],apple:[{url:"/brand/icon-180.png",sizes:"180x180",type:"image/png"}]},
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {width:"device-width",initialScale:1,viewportFit:"cover"};

export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body><NatureShell/><div id="application-surface">{children}</div><PwaControls/></body></html>;
}
