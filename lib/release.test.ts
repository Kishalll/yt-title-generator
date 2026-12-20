import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { parseInput, parseRelease, writeRelease } from "./release.ts";
import type { ReleaseInput, Video } from "./types.ts";
import { toMinutes } from "./youtube.ts";

const input: ReleaseInput = { topic: "a lost satellite", kind: "song", tone: "Dreamy", past: "" };
const good = {
  titles: ["one", "Two", "Three", "Four", "Five"],
  description: "A song.",
  hashtags: ["#AI Music", "space", "#space", "#" + "x".repeat(31)],
  thumbnailText: "Still calling",
  tips: [{ kind: "idea", tip: "keep it short.", why: "Short is easy to read.", video: 1 }],
};
const videos: Video[] = [{ id: "a", title: "Beach House - Space Song", channel: "C", views: 1, thumbnail: "t" }];

type Reply = object | number;
let replies: { gemini: (prompt: string) => Reply; nim: (prompt: string) => Reply; search: () => Reply };
let calls: string[];
const answer = (prompt: string) => (prompt.startsWith("Write one YouTube search phrase") ? { phrase: "space songs" } : good);

console.warn = () => {};
globalThis.fetch = async (url, init) => {
  const href = String(url);
  const body = init?.body ? JSON.parse(String(init.body)) : {};
  const send = (reply: Reply, wrap: (reply: object) => object) =>
    typeof reply === "number" ? new Response("", { status: reply }) : Response.json(wrap(reply));
  if (href.includes("generativelanguage")) {
    calls.push("gemini");
    return send(replies.gemini(body.input), (r) => ({
      steps: [{ type: "thought" }, { type: "model_output", content: [{ type: "text", text: JSON.stringify(r) }] }],
    }));
  }
  if (href.includes("nvidia")) {
    calls.push("nim");
    return send(replies.nim(body.messages[0].content), (r) => ({ choices: [{ message: { content: JSON.stringify(r) } }] }));
  }
  if (href.includes("/search?")) {
    calls.push(`search:${new URL(href).searchParams.get("q")}`);
    return send(replies.search(), (r) => r);
  }
  const video = (id: string, viewCount?: string, duration = "PT3M30S") =>
    ({ id, contentDetails: { duration }, snippet: { title: id, channelTitle: "C", thumbnails: { medium: { url: "t" } } }, statistics: { viewCount } });
  return Response.json({ items: [video("small", "10000"), video("unpopular", "9999"), video("hidden"), video("big", "90000"),
    video("a Short", "99999", "PT45S"), video("a mix", "99999", "PT2H")] });
};

beforeEach(() => {
  calls = [];
  replies = { gemini: answer, nim: answer, search: () => ({ items: [{ id: { videoId: "big" } }] }) };
});

test("uses NIM, skips Shorts, mixes and unpopular videos, and ranks references by views", async () => {
  const release = await writeRelease(input);
  assert.equal(release.writtenBy, "nim");
  assert.equal(release.references, "found");
  assert.deepEqual(release.videos.map((v) => v.id), ["big", "small"]);
  assert.deepEqual(calls, ["nim", "search:space songs", "nim"]);
});

test("switches to Gemini when NIM fails", async () => {
  replies.nim = () => 503;
  assert.equal((await writeRelease(input)).writtenBy, "gemini");
});

test("switches to Gemini when NIM's answer is unusable", async () => {
  replies.nim = (prompt) => ({ ...answer(prompt), titles: ["Only one"] });
  assert.equal((await writeRelease(input)).writtenBy, "gemini");
});

test("still writes titles when YouTube fails or finds nothing", async () => {
  replies.search = () => 403;
  const failed = await writeRelease(input);
  assert.deepEqual([failed.references, failed.titles.length, failed.tips.length], ["unavailable", 5, 3]);
  replies.search = () => ({ items: [] });
  assert.equal((await writeRelease(input)).references, "none");
});

test("tries again when both AIs are overloaded for a moment", async () => {
  let busy = 2;
  const flaky = (prompt: string) => (prompt.startsWith("Write one") ? answer(prompt) : busy-- > 0 ? 503 : answer(prompt));
  replies.nim = replies.gemini = flaky;
  assert.equal((await writeRelease(input)).titles.length, 5);
});

test("fails when both AIs keep failing", async () => {
  replies.gemini = replies.nim = () => 500;
  await assert.rejects(writeRelease(input), /Both AI services failed/);
  assert.ok(calls.includes("search:a lost satellite"), "searches with the topic itself");
});

test("parseRelease capitalizes titles, cleans hashtags and fills in missing tips", () => {
  const release = parseRelease(good, videos);
  assert.equal(release.titles[0], "One");
  assert.deepEqual(release.hashtags, ["#AIMusic", "#space"]);
  assert.deepEqual(release.tips.map((t) => t.kind), ["idea", "yours", "avoid"]);
  assert.deepEqual(release.tips[0], { kind: "idea", tip: "Keep it short", why: "Short is easy to read.", video: 0 });
  assert.equal(release.tips[1].video, undefined);
});

test("tips never carry exact titles, words or examples", () => {
  const broken = [
    { tip: "Use the word space", why: "It sets the scene." }, // from a reference title
    { tip: "Keep it short", why: "Try \u201cOrbit Lullaby\u201d instead." },
    { tip: "Name a place", why: "For example a city people know." },
    { tip: "Keep it short", why: "It helps.", video: 9 }, // no such reference
    { tip: "Keep it short", why: "x".repeat(131) },
  ];
  for (const tip of broken) {
    const [first] = parseRelease({ ...good, tips: [{ kind: "idea", video: 1, ...tip }] }, videos).tips;
    assert.equal(first.tip, "Use plain, everyday words", JSON.stringify(tip));
  }
});

test("parseRelease rejects long or repeated titles and junk hashtags", () => {
  assert.throws(() => parseRelease({ ...good, titles: [...good.titles.slice(1), "x".repeat(101)] }, []), /4 usable/);
  assert.throws(() => parseRelease({ ...good, titles: ["One", ...good.titles.slice(0, 4)] }, []), /4 usable/);
  assert.throws(() => parseRelease({ ...good, hashtags: ["#" + "x".repeat(31)] }, []), /hashtags/);
  assert.throws(() => parseRelease(null, []));
});

test("toMinutes reads YouTube durations", () => {
  assert.deepEqual(["PT45S", "PT3M30S", "PT1H", "P1DT1M", "nonsense"].map(toMinutes), [0.75, 3.5, 60, 1441, 0]);
});

test("parseInput accepts the form and explains what is wrong", () => {
  assert.deepEqual(parseInput({ ...input, topic: "  a lost satellite " }), input);
  for (const bad of [null, {}, { ...input, topic: "x".repeat(301) }, { ...input, kind: "ad" },
    { ...input, tone: "Angry" }, { ...input, past: "x".repeat(501) }]) {
    assert.equal(typeof parseInput(bad), "string");
  }
});
