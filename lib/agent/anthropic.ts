import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null = null;

export function getAnthropicClient(): Anthropic {
  if (!client) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error("ANTHROPIC_API_KEY is not configured");
    }
    client = new Anthropic({ apiKey });
  }
  return client;
}

/** Model IDs available for agent operations */
export const MODELS = {
  OPUS: "claude-opus-5-5",
  SONNET: "claude-sonnet-5-5",
} as const;

export type ModelId = (typeof MODELS)[keyof typeof MODELS];

/**
 * The model a request is retried on when the one asked for declines it
 * (stop_reason "refusal"). Security controls sit close to what the safety
 * classifiers look for, so the odd false positive is to be expected.
 */
export const FALLBACK_MODELS = {
  [MODELS.OPUS]: "claude-opus-4-8",
  [MODELS.SONNET]: "claude-sonnet-5",
} as const;

/** Any model a request can end up being answered by */
export type ServingModel = ModelId | (typeof FALLBACK_MODELS)[ModelId];

/** Approximate cost per million tokens (USD cents) */
export const MODEL_COSTS: Record<ServingModel, { input: number; output: number }> = {
  [MODELS.OPUS]: { input: 400, output: 2000 },
  [MODELS.SONNET]: { input: 200, output: 1000 },
  [FALLBACK_MODELS[MODELS.OPUS]]: { input: 500, output: 2500 },
  [FALLBACK_MODELS[MODELS.SONNET]]: { input: 200, output: 1000 },
};

/** Cost in cents, unrounded, so several calls can be added up first */
export function exactCostCents(model: string, inputTokens: number, outputTokens: number): number {
  const costs = MODEL_COSTS[model as ServingModel] ?? MODEL_COSTS[MODELS.OPUS];
  return (inputTokens / 1_000_000) * costs.input + (outputTokens / 1_000_000) * costs.output;
}

/** Calculate cost in cents from token counts */
export function calculateCostCents(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  return Math.ceil(exactCostCents(model, inputTokens, outputTokens));
}

/**
 * Create a message, and if the model declines it, send the same request once
 * more to its fallback model. Returns the response with the model that wrote
 * it, so callers can stay on the fallback for the rest of a conversation.
 * Thinking blocks the fallback cannot read are dropped by the API, unbilled.
 */
export async function createMessage(
  params: Omit<Anthropic.MessageCreateParamsNonStreaming, "model"> & { model: ServingModel }
): Promise<{ response: Anthropic.Message; model: ServingModel }> {
  const anthropic = getAnthropicClient();
  const response = await anthropic.messages.create(params);
  const fallback = FALLBACK_MODELS[params.model as ModelId];
  if (response.stop_reason !== "refusal" || !fallback) {
    return { response, model: params.model };
  }
  const retry = await anthropic.messages.create({ ...params, model: fallback });
  return { response: retry, model: fallback };
}
