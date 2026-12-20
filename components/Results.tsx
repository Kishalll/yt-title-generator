"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import { playPick } from "@/lib/sound";
import { LIMITS, type Note, type Release } from "@/lib/types";
import { CopyButton } from "./CopyButton";
import { Reel } from "./Reel";
import styles from "./mixtape.module.css";

const NOTE_LABELS: Record<Note["kind"], string> = { pattern: "What works", do: "Do this", avoid: "Avoid" };
const views = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
/** When each title is written out, in milliseconds. Each starts when the one above it is finished. */
export function penTimes(titles: string[]) {
  let delay = 500;
  return titles.map((title) => {
    const times = { delay, length: 150 + title.length * 9 };
    delay += times.length;
    return times;
  });
}

const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export function Results({ release }: { release: Release }) {
  const [picked, setPicked] = useState(0);
  const { titles, videos, notes, references } = release;
  const title = titles[picked];
  const pen = penTimes(titles);
  const description = `${release.description}\n\n${release.hashtags.join(" ")}`;

  return (
    <>
      <fieldset className={styles.tracks}>
        <legend className={styles.heading}>Tracklist</legend>
        {titles.map((text, i) => (
          <div key={text} className={styles.track}>
            <label>
              <input type="radio" name="title" className={styles.hidden} checked={i === picked} onChange={() => { setPicked(i); playPick(); }} />
              <span className={styles.number}>{i + 1}</span>
              <span>
                <span className={styles.ink} style={{ "--time": `${pen[i].length}ms`, "--delay": `${pen[i].delay}ms` } as CSSProperties}>
                  {text}
                </span>
              </span>
            </label>
            <CopyButton text={text} label="Copy" what={text} />
          </div>
        ))}
      </fieldset>
      <p className={styles.small}>
        {title.length} of {LIMITS.title} characters.{" "}
        {title.length > 60 ? "This one may be cut off on phones." : "It should stay readable on phones."}
      </p>

      <div className={styles.columns}>
        <section>
          <h2 className={styles.heading}>Preview on YouTube</h2>
          <div className={styles.cover} aria-hidden="true">
            <p>{release.thumbnailText}</p>
            <svg viewBox="0 0 48 48" className={styles.play}>
              <circle cx="24" cy="24" r="24" fill="#000" fillOpacity="0.7" />
              <path d="M19 14.5v19L34.5 24z" fill="#fff" />
            </svg>
            <div className={styles.window}><Reel /><Reel /></div>
            <span className={styles.length}>3:45</span>
          </div>
          <p className={styles.previewTitle}>{title}</p>
          <p className={styles.small}>Your channel</p>
          <div className={styles.thumbnailText}>
            <p>Suggested thumbnail text <strong>{release.thumbnailText}</strong></p>
            <CopyButton text={release.thumbnailText} label="Copy" what={release.thumbnailText} />
          </div>
        </section>
        <section>
          <h2 className={styles.heading}>Liner notes</h2>
          <p>{release.description}</p>
          <p className={styles.tags}>{release.hashtags.join(" ")}</p>
          <CopyButton text={description} label="Copy description" what="with hashtags" boxed />
        </section>
      </div>

      <section>
        <h2 className={styles.heading}>Popular on YouTube</h2>
        {references === "found" ? (
          <>
            <ul className={styles.videos}>
              {videos.map((video) => (
                <li key={video.id}>
                  <a href={watchUrl(video.id)} target="_blank" rel="noreferrer">
                    <Image src={video.thumbnail} alt="" width={320} height={180} unoptimized />
                    <span className={styles.videoTitle}>{video.title}</span>
                  </a>
                  <p className={styles.small}>{video.channel}, {views.format(video.views)} views</p>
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
      </section>

      {notes.length > 0 && (
        <section>
          <h2 className={styles.heading}>Publisher&apos;s notes</h2>
          <ul className={styles.notes}>
            {notes.map((note) => (
              <li key={note.text}>
                <h3>{NOTE_LABELS[note.kind]}</h3>
                <p>{note.text}</p>
                <p className={styles.small}>
                  From <a href={watchUrl(videos[note.video].id)} target="_blank" rel="noreferrer">{videos[note.video].title}</a>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
