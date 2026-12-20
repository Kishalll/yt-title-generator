type Schema = Record<string, unknown>;
type Writer = "gemini" | "nim";
type Options = {
  timeoutSeconds: number;
  /** Reuses the answer to an identical request for this long. */
  cacheSeconds?: number;
  /** Pauses, then asks both again if neither answers. They are sometimes overloaded for a moment. */
  retry?: boolean;
};

async function post(url: string, headers: Record<string, string>, body: unknown, options: Options) {
  const res = await fetch(url, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(options.timeoutSeconds * 1000),
    ...(options.cacheSeconds ? { next: { revalidate: options.cacheSeconds } } : { cache: "no-store" }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function askGemini(prompt: string, schema: Schema, options: Options): Promise<string> {
  const data = await post(
    "https://generativelanguage.googleapis.com/v1beta/interactions",
    { "x-goog-api-key": process.env.GEMINI_API_KEY ?? "", "Api-Revision": "2026-05-20" },
    {
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      input: prompt,
      generation_config: { thinking_level: "low" }, // higher levels leaked thoughts into the hashtags
      response_format: { type: "text", mime_type: "application/json", schema },
    },
    options,
  );
  return (data.steps as { type: string; content?: { type: string; text?: string }[] }[])
    .filter((step) => step.type === "model_output")
    .flatMap((step) => step.content ?? [])
    .map((part) => part.text ?? "")
    .join("");
}

async function askNim(prompt: string, schema: Schema, options: Options): Promise<string> {
  const data = await post(
    "https://integrate.api.nvidia.com/v1/chat/completions",
    { Authorization: `Bearer ${process.env.NVIDIA_API_KEY ?? ""}` },
    {
      model: process.env.NVIDIA_MODEL || "qwen/qwen4-35b-a3b",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 3000,
      chat_template_kwargs: { enable_thinking: false }, // thinking took up to 59s in testing
      response_format: { type: "json_schema", json_schema: { name: "answer", schema, strict: true } },
    },
    options,
  );
  return data.choices[0].message.content;
}

/** Asks NVIDIA NIM, whose model gave better titles and tips in testing, then Gemini. An answer that `parse` rejects counts as a failure. */
export async function askAI<T>(
  prompt: string,
  schema: Schema,
  parse: (answer: unknown) => T,
  options: Options,
): Promise<{ answer: T; writtenBy: Writer }> {
  for (const [writtenBy, ask] of [["nim", askNim], ["gemini", askGemini]] as const) {
    try {
      return { answer: parse(JSON.parse(await ask(prompt, schema, options))), writtenBy };
    } catch (error) {
      console.warn(`${writtenBy} failed:`, error instanceof Error ? error.message : error);
    }
  }
  if (options.retry) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return askAI(prompt, schema, parse, { ...options, retry: false });
  }
  throw new Error("Both AI services failed");
}
