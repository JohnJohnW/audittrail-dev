import { describe, it, expect, vi, beforeEach } from "vitest";

// Use vi.hoisted so the mock function is available inside the vi.mock factory
const mockCreate = vi.hoisted(() => vi.fn());

vi.mock("@anthropic-ai/sdk", () => {
  class Anthropic {
    messages = { create: mockCreate };

    constructor(_options?: unknown) {}
  }
  return { default: Anthropic };
});

import { MODELS, FALLBACK_MODELS, calculateCostCents, createMessage } from "@/lib/agent/anthropic";

const reply = (stop_reason: string) => ({
  stop_reason,
  content: stop_reason === "refusal" ? [] : [{ type: "text", text: "ok" }],
  usage: { input_tokens: 100, output_tokens: 50 },
});

const request = {
  max_tokens: 1000,
  messages: [{ role: "user" as const, content: "Assess control AC-2" }],
};

describe("createMessage", () => {
  beforeEach(() => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    mockCreate.mockReset();
  });

  it("returns the first answer when the model does not decline", async () => {
    mockCreate.mockResolvedValueOnce(reply("end_turn"));

    const { response, model } = await createMessage({ ...request, model: MODELS.OPUS });

    expect(model).toBe(MODELS.OPUS);
    expect(response.stop_reason).toBe("end_turn");
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it("retries a declined request once on the fallback model", async () => {
    mockCreate.mockResolvedValueOnce(reply("refusal")).mockResolvedValueOnce(reply("end_turn"));

    const { response, model } = await createMessage({ ...request, model: MODELS.SONNET });

    expect(model).toBe(FALLBACK_MODELS[MODELS.SONNET]);
    expect(response.stop_reason).toBe("end_turn");
    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(mockCreate.mock.calls[1][0]).toMatchObject({
      ...request,
      model: FALLBACK_MODELS[MODELS.SONNET],
    });
  });

  it("does not retry when the fallback model itself declines", async () => {
    mockCreate.mockResolvedValueOnce(reply("refusal"));

    const { response, model } = await createMessage({
      ...request,
      model: FALLBACK_MODELS[MODELS.OPUS],
    });

    expect(model).toBe(FALLBACK_MODELS[MODELS.OPUS]);
    expect(response.stop_reason).toBe("refusal");
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });
});

describe("calculateCostCents", () => {
  it("prices each model per million tokens", () => {
    expect(calculateCostCents(MODELS.OPUS, 1_000_000, 1_000_000)).toBe(2400);
    expect(calculateCostCents(MODELS.SONNET, 1_000_000, 1_000_000)).toBe(1200);
    expect(calculateCostCents(FALLBACK_MODELS[MODELS.OPUS], 1_000_000, 1_000_000)).toBe(3000);
  });

  it("rounds up to the next cent", () => {
    expect(calculateCostCents(MODELS.SONNET, 1, 1)).toBe(1);
  });
});
