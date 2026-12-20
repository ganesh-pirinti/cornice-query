import Anthropic from "@anthropic-ai/sdk";
import { localReply, systemPrompt } from "@/lib/ai";
import { getPublishedBuilds } from "@/lib/builds";
import { env } from "@/lib/env";
import { hit, LIMITS } from "@/lib/rate-limit";
import { clientKey, sameOrigin } from "@/lib/request";
import { chatSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BODY = 24_000;

function fail(status: number, message: string) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

let client: Anthropic | null = null;

const TEXT_HEADERS = {
  "Content-Type": "text/plain; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "Not allowed");
  const aiOff = env.AI_PROVIDER === "off" || !env.ANTHROPIC_API_KEY;

  const len = Number(req.headers.get("content-length") ?? "0");
  if (!len || len > MAX_BODY) return fail(413, "Message too long");
  let body: unknown;
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return fail(413, "Message too long");
    body = JSON.parse(raw);
  } catch {
    return fail(400, "Invalid request");
  }
  const parsed = chatSchema.safeParse(body);
  if (!parsed.success) return fail(400, "Invalid request");

  const key = await clientKey();
  const [burst, daily] = await Promise.all([hit(`chat:b:${key}`, LIMITS.chatBurst), hit(`chat:d:${key}`, LIMITS.chatDaily)]);
  if (!burst || !daily) return fail(429, "Too many questions. Please wait a little and try again.");

  const builds = await getPublishedBuilds().catch(() => []);

  // No model configured: answer from the prepared knowledge base instead.
  if (aiOff) {
    return new Response(localReply(parsed.data.messages, builds), { headers: TEXT_HEADERS });
  }

  client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 50_000 });

  const stream = client.beta.messages.stream({
    model: env.AI_MODEL,
    max_tokens: 1200,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    system: systemPrompt(builds),
    messages: parsed.data.messages,
  });

  const encoder = new TextEncoder();
  const body$ = new ReadableStream<Uint8Array>({
    async start(controller) {
      let wrote = false;
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            wrote = true;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal" && !wrote) {
          controller.enqueue(encoder.encode("I can't help with that here. For anything about a project, use the form or the CQ WhatsApp channel."));
        }
      } catch (err) {
        const status = err instanceof Anthropic.APIError ? err.status : undefined;
        console.error("chat failed", status ?? "network");
        controller.enqueue(encoder.encode(wrote ? "\n\n[The answer was cut off. Please try again.]" : "\u0000ERROR"));
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(body$, { headers: TEXT_HEADERS });
}
