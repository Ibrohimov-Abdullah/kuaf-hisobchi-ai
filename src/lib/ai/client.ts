import "server-only";
import Anthropic from "@anthropic-ai/sdk";

// The API key lives only on the server (env var). The browser and the Telegram
// client never talk to Claude directly.
export const anthropic = new Anthropic({ maxRetries: 2, timeout: 120_000 });
export const MODEL = "claude-opus-5-5";

type CreateParams = Omit<Anthropic.Beta.Messages.MessageCreateParamsNonStreaming, "model" | "betas" | "fallbacks">;

/**
 * One Claude call. Server-side refusal fallback is on ("default" routing), so a
 * classifier false-positive is retried on a fallback model instead of failing the demo.
 */
export async function claude(params: CreateParams & { max_tokens?: number }) {
  const res = await anthropic.beta.messages.create({
    model: MODEL,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    ...params,
    max_tokens: params.max_tokens ?? 16000,
  });
  if (res.stop_reason === "refusal") throw new Error("AI so'rovni bajara olmadi");
  return res;
}

export function textOf(res: Anthropic.Beta.Messages.BetaMessage): string {
  return res.content
    .filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

/** Structured output: Claude is constrained to the JSON schema, then we parse it. */
export async function claudeJson<T>(
  params: Omit<CreateParams, "output_config"> & { schema: Record<string, unknown>; effort?: "low" | "medium" | "high" },
): Promise<T> {
  const { schema, effort, ...rest } = params;
  const res = await claude({
    ...rest,
    output_config: { effort: effort ?? "low", format: { type: "json_schema", schema } },
  });
  return JSON.parse(textOf(res)) as T;
}

export function aiEnabled() {
  return !!process.env.ANTHROPIC_API_KEY;
}
