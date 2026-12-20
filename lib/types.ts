export const TONES = ["Cinematic", "Dreamy", "Hype", "Lo-fi"] as const;
export const LIMITS = { topic: 300, past: 500, title: 100 } as const;

export type ReleaseInput = {
  topic: string;
  kind: "song" | "film";
  tone: (typeof TONES)[number];
  past: string;
};

export type Video = {
  id: string;
  title: string;
  channel: string;
  views: number;
  thumbnail: string;
};

export type Tip = {
  kind: "idea" | "yours" | "avoid";
  tip: string;
  why: string;
  /** Index into Release.videos. Missing on a standard tip. */
  video?: number;
};

export type Release = {
  titles: string[];
  description: string;
  hashtags: string[];
  thumbnailText: string;
  /** Always one of each kind, in the order above. */
  tips: Tip[];
  videos: Video[];
  /** "unavailable" means the YouTube request failed, "none" means it found nothing. */
  references: "found" | "none" | "unavailable";
  writtenBy: "gemini" | "nim";
};
