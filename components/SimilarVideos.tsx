import Image from "next/image";
import type { CSSProperties } from "react";
import type { Release } from "@/lib/types";
import styles from "./mixtape.module.css";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
export const formatViews = (views: number) => `${compact.format(views)} views`;
export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export function SimilarVideos({ release: { videos, references } }: { release: Release }) {
  return (
    <>
      <h2 className={styles.heading}>Similar popular titles on YouTube</h2>
      {references === "found" ? (
        <>
          <ul className={styles.videos} style={{ "--count": videos.length } as CSSProperties}>
            {videos.map((video) => (
              <li key={video.id}>
                <a href={watchUrl(video.id)} target="_blank" rel="noreferrer">
                  <Image src={video.thumbnail} alt="" width={320} height={180} unoptimized />
                  <span className={styles.videoTitle}>{video.title}</span>
                </a>
                <p className={styles.small}>{video.channel}, {formatViews(video.views)}</p>
              </li>
            ))}
          </ul>
          <p className={styles.small}>Videos and view counts from YouTube.</p>
        </>
      ) : (
        <p>
          {references === "none"
            ? "No popular videos matched this topic, so the titles were written without references."
            : "YouTube search isn't available right now, so the titles were written without references."}
        </p>
      )}
    </>
  );
}
