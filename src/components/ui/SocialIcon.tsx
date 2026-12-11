import type { SocialPlatform } from "@/config/site";

/** Simplified platform glyphs used only to link to official profiles. */
const paths: Partial<Record<SocialPlatform, string>> = {
  instagram: "M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 4.7a5.1 5.1 0 1 0 0 10.2 5.1 5.1 0 0 0 0-10.2zm0 8.4a3.3 3.3 0 1 1 0-6.6 3.3 3.3 0 0 1 0 6.6zm5.3-9.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z",
  youtube: "M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.7 15.1V8.9L15.5 12l-5.8 3.1z",
  tiktok: "M16.6 2h-3.3v13.3a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9.1a6.3 6.3 0 1 0 5.3 6.2V8.6a8 8 0 0 0 4.6 1.5V6.8a4.7 4.7 0 0 1-4.6-4.8z",
  spotify: "M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21zm4.8 15.2a.7.7 0 0 1-.9.2c-2.5-1.5-5.6-1.9-9.3-1a.7.7 0 1 1-.3-1.3c4-.9 7.5-.5 10.3 1.2.3.2.4.6.2.9zm1.3-2.9a.8.8 0 0 1-1.1.3c-2.8-1.7-7.2-2.2-10.5-1.2a.8.8 0 1 1-.5-1.6c3.8-1.1 8.6-.6 11.8 1.4.4.2.5.7.3 1.1zm.1-3c-3.4-2-9-2.2-12.2-1.2a1 1 0 1 1-.6-1.9c3.7-1.1 9.9-.9 13.8 1.4a1 1 0 0 1-1 1.7z",
  soundcloud: "M1 14.5c0 .3.2.5.4.5s.4-.2.4-.5l.3-2-.3-2c0-.3-.2-.4-.4-.4s-.4.2-.4.4L.8 12.5l.2 2zm2-3.6c0-.3-.2-.5-.5-.5s-.5.2-.5.5L1.7 14.5l.3 3.4c0 .3.2.5.5.5s.5-.2.5-.5l.3-3.4-.3-3.6zM5 9.4c-.3 0-.6.3-.6.6l-.3 4.5.3 3.4c0 .3.3.6.6.6s.6-.3.6-.6l.3-3.4L5.6 10c0-.3-.3-.6-.6-.6zm2.3-.5c-.4 0-.7.3-.7.7l-.2 4.9.2 3.3c0 .4.3.7.7.7s.7-.3.7-.7l.3-3.3-.3-4.9c0-.4-.3-.7-.7-.7zm2.6-.9a.8.8 0 0 0-.8.8l-.2 5.7.2 3.2c0 .4.4.8.8.8s.8-.4.8-.8l.2-3.2-.2-5.7a.8.8 0 0 0-.8-.8zm9.3 2.1c-.4 0-.8.1-1.2.2A5.4 5.4 0 0 0 12.6 6c-.5 0-1 .1-1.5.3-.2.1-.2.2-.2.4v11.2c0 .2.2.4.4.4h7.9a3.4 3.4 0 0 0 0-6.8z",
  appleMusic: "M20 3.2v12.3a3.2 3.2 0 1 1-2-3V7.4L9.5 9.2v8.5a3.2 3.2 0 1 1-2-3V5.5L20 3.2z",
};

export function SocialIcon({ platform, className = "h-5 w-5" }: { platform: SocialPlatform; className?: string }) {
  const d = paths[platform];
  if (!d) {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M9 15V9l6 3-6 3z" fill="currentColor" /></svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor"><path d={d} /></svg>
  );
}

export const platformLabels: Record<SocialPlatform, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  spotify: "Spotify",
  appleMusic: "Apple Music",
  youtubeMusic: "YouTube Music",
  soundcloud: "SoundCloud",
  audiomack: "Audiomack",
  deezer: "Deezer",
  tidal: "TIDAL",
};
