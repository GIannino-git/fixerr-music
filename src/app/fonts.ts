import localFont from "next/font/local";

// Both fonts are SIL Open Font License 1.1 (see src/app/fonts/OFL-*.txt), self-hosted.
export const anton = localFont({
  src: "./fonts/Anton-Regular.woff2",
  variable: "--font-anton",
  display: "swap",
  weight: "400",
  preload: true,
});

export const inter = localFont({
  src: "./fonts/Inter-Variable.woff2",
  variable: "--font-inter",
  display: "swap",
  weight: "100 900",
});
