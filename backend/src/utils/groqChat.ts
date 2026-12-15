/**
 * One Groq chat-completion call made by the server. Returns the reply text; throws when the provider is not configured,
 * fails or times out. Usage and cost are recorded by aiUsageCapture like every other provider call.
 */
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-oss-120b";
const TIMEOUT_MS = 45_000;

export async function groqChat(opts: {
  messages: { role: "system" | "user" | "assistant"; content: string }[];
  maxTokens: number;
  temperature?: number;
  json?: boolean;
}): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY is not configured");
  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || DEFAULT_MODEL,
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens,
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
      messages: opts.messages,
    }),
  });
  const data: any = await res.json().catch(() => null);
  // In JSON mode Groq refuses a reply that is not strict JSON (400 json_validate_failed) but returns what the model wrote.
  // That text is handed back so the caller's own tolerant parser and checks decide, instead of showing an error.
  if (res.status === 400 && opts.json && typeof data?.error?.failed_generation === "string" && data.error.failed_generation.includes("{")) {
    return data.error.failed_generation;
  }
  if (!res.ok || !data || data.error) throw new Error(`Groq request failed (${res.status}${data?.error?.code ? `, ${data.error.code}` : ""})`);
  const content = data.choices?.[0]?.message?.content;
  return typeof content === "string" ? content : "";
}
