import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { parseInput, parseRelease, writeRelease } from "./release.ts";
import type { ReleaseInput } from "./types.ts";
import { toMinutes } from "./youtube.ts";

const input: ReleaseInput = { topic: "a lost satellite", kind: "song", tone: "Dreamy", past: "" };
const good = {
  titles: ["one", "Two", "Three", "Four", "Five"],
  description: "A song.",
  hashtags: ["#AI Music", "space", "#space", "#" + "x".repeat(31)],
  thumbnailText: "Still calling",
  notes: [{ kind: "do", text: "Ask a question.", video: 1 }, { kind: "avoid", text: "Cites nothing.", video: 9 }],
};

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

test("uses Gemini, skips Shorts, mixes and unpopular videos, and ranks references by views", async () => {
  const release = await writeRelease(input);
  assert.equal(release.writtenBy, "gemini");
  assert.equal(release.references, "found");
  assert.deepEqual(release.videos.map((v) => v.id), ["big", "small"]);
  assert.deepEqual(calls, ["gemini", "search:space songs", "gemini"]);
});

test("switches to NIM when Gemini fails", async () => {
  replies.gemini = () => 503;
  assert.equal((await writeRelease(input)).writtenBy, "nim");
});

test("switches to NIM when Gemini's answer is unusable", async () => {
  replies.gemini = (prompt) => ({ ...answer(prompt), titles: ["Only one"] });
  assert.equal((await writeRelease(input)).writtenBy, "nim");
});

test("still writes titles when YouTube fails or finds nothing", async () => {
  replies.search = () => 403;
  const failed = await writeRelease(input);
  assert.deepEqual([failed.references, failed.titles.length, failed.notes], ["unavailable", 5, []]);
  replies.search = () => ({ items: [] });
  assert.equal((await writeRelease(input)).references, "none");
});

test("fails when both AIs fail", async () => {
  replies.gemini = replies.nim = () => 500;
  await assert.rejects(writeRelease(input), /Both AI services failed/);
  assert.ok(calls.includes("search:a lost satellite"), "searches with the topic itself");
});

test("parseRelease capitalizes titles, cleans hashtags and drops notes without a real reference", () => {
  const release = parseRelease(good, 2);
  assert.equal(release.titles[0], "One");
  assert.deepEqual(release.hashtags, ["#AIMusic", "#space"]);
  assert.deepEqual(release.notes, [{ kind: "do", text: "Ask a question.", video: 0 }]);
});

test("parseRelease rejects long or repeated titles and junk hashtags", () => {
  assert.throws(() => parseRelease({ ...good, titles: [...good.titles.slice(1), "x".repeat(101)] }, 0), /4 usable/);
  assert.throws(() => parseRelease({ ...good, titles: ["One", ...good.titles.slice(0, 4)] }, 0), /4 usable/);
  assert.throws(() => parseRelease({ ...good, hashtags: ["#" + "x".repeat(31)] }, 0), /hashtags/);
  assert.throws(() => parseRelease(null, 0));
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
