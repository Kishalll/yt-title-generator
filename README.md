# YouTube title generator

A cassette-style web app that writes YouTube titles and a description for a new song or short film. Describe your release and you get:

- 5 titles, a description, hashtags and thumbnail text
- a preview of how the video could look on YouTube
- popular videos on a similar theme, with real view counts
- a checklist of tips to tick off before you publish

Built for The Moon Devs' "Studio Tool" challenge (option 2, Idea machine).

## Run it

You need Node.js 22.6 or newer and three free API keys.

1. Install the packages:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in the keys:

   | Key | Where to get it |
   |---|---|
   | `NVIDIA_API_KEY` | [build.nvidia.com](https://build.nvidia.com) |
   | `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com/apikey) |
   | `YOUTUBE_API_KEY` | Google Cloud Console, with "YouTube Data API v3" enabled |

3. Check that all three keys work:

   ```bash
   npm run check:keys
   ```

4. Start the app and open http://localhost:3000:

   ```bash
   npm run dev
   ```

Run the tests with `npm test`.

To put it online, import the repo into Vercel and add the same three keys as environment variables.

## How it works

1. AI turns your topic into a short YouTube search.
2. The app takes the most relevant results, leaves out Shorts, long mixes and videos under 10,000 views, and keeps the 5 most viewed.
3. AI writes the titles and tips with those videos as references.
4. The server checks every answer before showing it: 5 different titles of 100 characters or fewer, and tips that give ideas without quoting anyone's title.

If something fails, the app keeps going:

| What fails | What happens |
|---|---|
| NVIDIA NIM (Qwen) | Gemini writes instead |
| YouTube search | Titles are still written, and the page says there are no references |
| Both AIs | The app waits a moment and asks both again. If that fails too, you see a clear message and keep what you typed |

The app uses Next.js and TypeScript. The animations are CSS, and the cassette sounds are generated in the browser, so there are no audio files. Reduced-motion settings are respected, and the mute button remembers your choice.

## Where RAG is used

Retrieval-augmented generation (RAG) means looking something up first, then having AI write with what was found. Here, the app looks up popular YouTube videos before it writes.

**How and where**

| Step | What happens | Code |
|---|---|---|
| Retrieve | AI turns the topic into a search phrase, and YouTube returns similar popular videos | `phrasePrompt` in `lib/release.ts`, then `lib/youtube.ts` |
| Augment | The titles, channels and view counts of up to 5 videos are added to the AI's instructions, marked as data so that text inside them isn't followed as a command | `releasePrompt` in `lib/release.ts` |
| Generate | AI writes the titles, description, hashtags and tips, and the server checks them | `lib/ai.ts`, then `parseRelease` in `lib/release.ts` |

**Why**

- The AI works from real, current videos instead of guessing what is popular.
- You can check it: the videos are shown on the page, and each tip based on one links to it.

**Why there is no vector database**

Vector databases help when you search a large collection of your own. Here YouTube does the searching, and only 5 videos are needed at a time. A live search also stays current, and YouTube limits how long its data can be stored.

RAG isn't required to write titles. If YouTube search fails, the app still writes them, but without references.

## Good to know

- YouTube allows 100 searches a day by default. Repeated topics reuse the same search for a day.
- Your topic and past titles are sent to NVIDIA or Google to write the titles. On Gemini's free tier, Google may use them to improve its products.
- The app has no sign-in and no database. Your mute setting is kept in your browser.
- The tips are based on titles, channels and view counts. The AI can't see thumbnails.
