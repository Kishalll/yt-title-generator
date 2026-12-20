// Makes one tiny request with each key. Run: npm run check:keys
const env = process.env;

const checks = [
  {
    name: "Gemini",
    key: "GEMINI_API_KEY",
    url: "https://generativelanguage.googleapis.com/v1beta/interactions",
    headers: { "x-goog-api-key": env.GEMINI_API_KEY, "Api-Revision": "2026-05-20" },
    body: {
      model: env.GEMINI_MODEL,
      input: "Reply with the word ready.",
      generation_config: { thinking_level: "low" },
    },
  },
  {
    name: "NVIDIA NIM",
    key: "NVIDIA_API_KEY",
    url: "https://integrate.api.nvidia.com/v1/chat/completions",
    headers: { Authorization: `Bearer ${env.NVIDIA_API_KEY}` },
    body: {
      model: env.NVIDIA_MODEL,
      messages: [{ role: "user", content: "Reply with the word ready." }],
      max_tokens: 16,
      chat_template_kwargs: { enable_thinking: false }, // thinking took up to 59s in testing
    },
  },
  {
    name: "YouTube",
    key: "YOUTUBE_API_KEY",
    // videos.list costs 1 unit and leaves the 100-a-day search limit alone.
    url: "https://www.googleapis.com/youtube/v3/videos?part=id&chart=mostPopular&maxResults=1",
    headers: { "x-goog-api-key": env.YOUTUBE_API_KEY },
  },
];

async function check({ name, key, url, headers, body }) {
  if (!env[key]) return `MISSING  ${name}: add ${key} to .env.local`;
  try {
    const res = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: { ...headers, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(45_000),
    });
    if (res.ok) return `OK       ${name}${body ? ` (${body.model})` : ""}`;
    const text = await res.text();
    let reason = text;
    try {
      const json = [JSON.parse(text)].flat()[0]; // Gemini wraps errors in an array
      reason = json.error?.message ?? json.detail ?? text;
    } catch {}
    return `FAILED   ${name}: ${res.status} ${String(reason).replaceAll(env[key], "[key]").slice(0, 300)}`;
  } catch (error) {
    return `FAILED   ${name}: ${error.name === "TimeoutError" ? "no answer in 45 seconds" : error.message}`;
  }
}

const results = await Promise.all(checks.map(check));
console.log(results.join("\n"));
process.exitCode = results.every((line) => line.startsWith("OK")) ? 0 : 1;
