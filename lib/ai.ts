export type AiProvider = "groq" | "openrouter";

export type AiStatus = {
  configured: boolean;
  provider: AiProvider | null;
  model: string | null;
};

export function getAiStatus(): AiStatus {
  if (process.env.GROQ_API_KEY) {
    return {
      configured: true,
      provider: "groq",
      model: process.env.GROQ_MODEL || "llama-3.1-8b-instant",
    };
  }
  if (process.env.OPENROUTER_API_KEY) {
    return {
      configured: true,
      provider: "openrouter",
      model: process.env.OPENROUTER_MODEL || "openrouter/free",
    };
  }
  return { configured: false, provider: null, model: null };
}

export async function askDeckAi(system: string, user: string): Promise<string> {
  const status = getAiStatus();
  if (!status.configured || !status.provider || !status.model) {
    throw new Error("Nenhuma chave de IA configurada. Defina GROQ_API_KEY ou OPENROUTER_API_KEY.");
  }

  const endpoint =
    status.provider === "groq"
      ? "https://api.groq.com/openai/v1/chat/completions"
      : "https://openrouter.ai/api/v1/chat/completions";
  const key = status.provider === "groq" ? process.env.GROQ_API_KEY : process.env.OPENROUTER_API_KEY;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: status.model,
      temperature: 0.3,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`IA ${status.provider} respondeu ${response.status}`);
  }
  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return payload.choices?.[0]?.message?.content?.trim() || "A IA não devolveu texto.";
}
