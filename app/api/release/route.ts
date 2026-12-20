import { parseInput, writeRelease } from "@/lib/release";

export const maxDuration = 120;

export async function POST(request: Request) {
  const input = parseInput(await request.json().catch(() => null));
  if (typeof input === "string") return Response.json({ error: input }, { status: 400 });
  try {
    return Response.json(await writeRelease(input));
  } catch {
    return Response.json(
      { error: "The title writers aren't answering right now. Wait a minute, then try again." },
      { status: 502 },
    );
  }
}
