import type { ReleaseInput, Video } from "./types.ts";

const DAY = 60 * 60 * 24;

// Keeps full releases only: no Shorts, hour-long mixes or whole movies.
const MINUTES = { song: [1.5, 10], film: [2, 45] } as const;
const MIN_VIEWS = 10_000;

/** Reads YouTube durations such as "PT1H2M3S". */
export function toMinutes(duration: string) {
  const [, d = 0, h = 0, m = 0, s = 0] = duration.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/) ?? [];
  return Number(d) * 1440 + Number(h) * 60 + Number(m) + Number(s) / 60;
}

async function get(path: string, params: Record<string, string>) {
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams(params)}`, {
    headers: { "x-goog-api-key": process.env.YOUTUBE_API_KEY ?? "" },
    signal: AbortSignal.timeout(8000),
    // Repeat searches are free for a day. YouTube allows 100 searches a day and 30 days of storage.
    next: { revalidate: DAY },
  });
  if (!res.ok) throw new Error(`YouTube HTTP ${res.status}`);
  return res.json();
}

type Item = {
  id: string;
  snippet: { title: string; channelTitle: string; thumbnails: Record<string, { url: string } | undefined> };
  statistics?: { viewCount?: string };
  contentDetails: { duration: string };
};

/** The most viewed of the most relevant videos. Searching by views alone returns off-topic hits. */
export async function findPopularVideos(phrase: string, kind: ReleaseInput["kind"]): Promise<Video[]> {
  const search = await get("search", {
    part: "id",
    type: "video",
    q: phrase,
    maxResults: "50",
    safeSearch: "strict",
    ...(kind === "song" ? { videoCategoryId: "10" } : {}),
  });
  const ids = (search.items as { id: { videoId: string } }[]).map((item) => item.id.videoId);
  if (!ids.length) return [];

  const details = await get("videos", { part: "snippet,statistics,contentDetails", id: ids.join(",") });
  const [shortest, longest] = MINUTES[kind];
  return (details.items as Item[])
    .filter(({ contentDetails }) => {
      const minutes = toMinutes(contentDetails.duration);
      return minutes >= shortest && minutes <= longest;
    })
    .map(({ id, snippet, statistics }) => ({
      id,
      title: snippet.title,
      channel: snippet.channelTitle,
      views: Number(statistics?.viewCount ?? 0), // missing when the count is hidden
      thumbnail: (snippet.thumbnails.medium ?? snippet.thumbnails.default)?.url ?? "",
    }))
    .filter((video) => video.views >= MIN_VIEWS)
    .slice(0, 12)
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);
}
