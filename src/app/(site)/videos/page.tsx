import type { Metadata } from "next";
import { PageHero, Section, EmptyState } from "@/components/ui/Section";
import { VideoLibrary } from "@/components/media/VideoLibrary";
import { getVideos } from "@/lib/content/repo";
import { requireFeature } from "@/lib/features";
import { getCurrentUser } from "@/lib/auth";
import { hasTierAccess } from "@/lib/membership";
import type { Video } from "@/lib/content/types";

export const metadata: Metadata = { title: "Videos", description: "Official music videos, live performances, studio sessions, behind the scenes and interviews.", alternates: { canonical: "/videos" } };

export default async function VideosPage() {
  await requireFeature("videos");
  const [videos, user] = await Promise.all([getVideos(), getCurrentUser()]);
  const tier = user?.tier ?? "none";
  // Strip media references from locked videos server-side so nothing leaks to the client.
  const locked: string[] = [];
  const safe: Video[] = videos.map((v) => {
    const req = v.visibility === "public" ? "public" : v.visibility;
    if (hasTierAccess(tier, req)) return v;
    locked.push(v.id);
    return { ...v, youtubeId: null, videoUrl: null };
  });
  return (
    <>
      <PageHero eyebrow="Watch" title="Videos" intro="Official videos, live performances, studio sessions and behind the scenes." />
      <Section>{safe.length ? <VideoLibrary videos={safe} lockedIds={locked} /> : <EmptyState title="No videos yet" />}</Section>
    </>
  );
}
