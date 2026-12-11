"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import { useReducedMotionSafe } from "@/components/ui/useReducedMotionSafe";
import { ArrowDown } from "lucide-react";
import { useRef } from "react";
import type { SocialPlatform } from "@/config/site";
import { SocialIcon, platformLabels } from "@/components/ui/SocialIcon";
import { buttonClass } from "@/components/ui/Button";
import { PlayButton } from "@/components/music/PlayButton";
import type { PlayerTrack } from "@/components/music/PlayerProvider";

type Props = {
  brand: string;
  headline: string;
  subheadline: string;
  media: { image: string | null; video: string | null; poster: string | null };
  socials: [SocialPlatform, string][];
  listenTracks: PlayerTrack[];
  listenHref: string;
  videoHref: string | null;
  bookHref: string | null;
  labels: { listen: string; watch: string; book: string; scroll: string };
};

const r = (n: number) => Math.round(n * 10) / 10;

function GenerativeBackdrop() {
  // Generated waveform skyline — stands in until official photography is supplied.
  const bars = Array.from({ length: 96 }, (_, i) => Math.round((18 + Math.abs(Math.sin(i * 0.37) * 52 + Math.sin(i * 0.11) * 30)) * 10) / 10);
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_70%_20%,rgba(255,31,61,0.22),transparent_60%),radial-gradient(ellipse_60%_50%_at_10%_90%,rgba(217,151,63,0.14),transparent_60%)]" />
      <svg className="absolute inset-x-0 bottom-0 h-[55%] w-full opacity-40" viewBox="0 0 960 200" preserveAspectRatio="none">
        {bars.map((h, i) => (
          <rect key={i} x={i * 10} y={r(200 - h * 1.6)} width="4" height={r(h * 1.6)} fill={i % 9 === 0 ? "#ff1f3d" : "#f3f1ec"} opacity={i % 9 === 0 ? 0.9 : 0.18}>
            <animate attributeName="height" values={`${r(h * 1.6)};${r(h * 0.6)};${r(h * 1.6)}`} dur={`${(2 + (i % 7) * 0.35).toFixed(2)}s`} repeatCount="indefinite" />
            <animate attributeName="y" values={`${r(200 - h * 1.6)};${r(200 - h * 0.6)};${r(200 - h * 1.6)}`} dur={`${(2 + (i % 7) * 0.35).toFixed(2)}s`} repeatCount="indefinite" />
          </rect>
        ))}
      </svg>
    </div>
  );
}

export function Hero(p: Props) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotionSafe();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "18%"]);
  const opacity = useTransform(scrollYProgress, [0, 0.8], [1, reduce ? 1 : 0.2]);
  const words = p.headline.split(" ");

  return (
    <section ref={ref} className="relative flex min-h-[100svh] items-end overflow-hidden" aria-labelledby="hero-title">
      <motion.div className="absolute inset-0" style={{ y }}>
        {p.media.video ? (
          <video className="film h-full w-full object-cover" autoPlay={!reduce} muted loop playsInline poster={p.media.poster ?? undefined} preload="metadata" aria-hidden>
            <source src={p.media.video} type="video/mp4" />
          </video>
        ) : p.media.image ? (
          <Image src={p.media.image} alt="" fill priority sizes="100vw" className="film object-cover" />
        ) : (
          <GenerativeBackdrop />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/65 to-ink/45" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/70 via-ink/20 to-transparent" />
      </motion.div>

      <motion.div style={{ opacity }} className="relative z-10 mx-auto w-full max-w-[1400px] px-5 pb-24 pt-40 md:px-10 md:pb-28">
        <motion.p className="eyebrow mb-6 flex items-center gap-3 text-bone/80" initial={reduce ? false : { opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2, duration: 0.8 }}>
          <span className="h-px w-10 bg-red" aria-hidden /> {p.brand}
        </motion.p>
        <h1 id="hero-title" className="display max-w-6xl text-[clamp(3.4rem,10.5vw,10rem)]">
          <span className="sr-only">{p.brand} — </span>
          {words.map((w, i) => (
            <span key={`${w}-${i}`} className="inline-block overflow-hidden pb-[0.04em] pr-[0.18em] align-bottom">
              <motion.span
                className={`inline-block ${i === words.length - 1 ? "text-red" : ""}`}
                initial={reduce ? false : { y: "110%" }}
                animate={{ y: 0 }}
                transition={{ delay: 0.35 + i * 0.08, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              >
                {w}
              </motion.span>
            </span>
          ))}
        </h1>
        {p.subheadline && !p.subheadline.startsWith("[") && <p className="mt-6 max-w-xl text-lg text-bone/75">{p.subheadline}</p>}
        <motion.div className="mt-10 flex flex-wrap items-center gap-3" initial={reduce ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, duration: 0.8 }}>
          {p.listenTracks.length > 0 ? (
            <PlayButton tracks={p.listenTracks} variant="text" label={p.labels.listen} />
          ) : (
            <Link href={p.listenHref} className={buttonClass("primary")}>{p.labels.listen}</Link>
          )}
          {p.videoHref && <Link href={p.videoHref} className={buttonClass("outline")}>{p.labels.watch}</Link>}
          {p.bookHref && <Link href={p.bookHref} className={buttonClass("outline")}>{p.labels.book}</Link>}
        </motion.div>
        <div className="mt-14 flex items-end justify-between">
          {p.socials.length > 0 && (
            <ul className="-ml-3 flex gap-1" aria-label="Social media">
              {p.socials.map(([pl, url]) => (
                <li key={pl}><a href={url} target="_blank" rel="noopener noreferrer" className="grid h-11 w-11 place-items-center text-bone/70 transition hover:text-red" aria-label={`${p.brand} on ${platformLabels[pl]}`}><SocialIcon platform={pl} /></a></li>
              ))}
            </ul>
          )}
          <a href="#latest" className="hidden min-h-11 items-center gap-3 text-[0.7rem] uppercase tracking-[0.24em] text-bone/70 hover:text-bone md:flex">
            {p.labels.scroll}
            <motion.span animate={reduce ? undefined : { y: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 1.8 }}><ArrowDown className="h-4 w-4" /></motion.span>
          </a>
        </div>
      </motion.div>
    </section>
  );
}
