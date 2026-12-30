import "server-only";

import { z } from "zod";
import { isValidCurrency, type OcrMenuPage } from "@/lib/menu-types";

export class MenuOcrConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MenuOcrConfigError";
  }
}

const arabicDigits: Record<string, string> = {
  "٠": "0",
  "١": "1",
  "٢": "2",
  "٣": "3",
  "٤": "4",
  "٥": "5",
  "٦": "6",
  "٧": "7",
  "٨": "8",
  "٩": "9",
  "۰": "0",
  "۱": "1",
  "۲": "2",
  "۳": "3",
  "۴": "4",
  "۵": "5",
  "۶": "6",
  "۷": "7",
  "۸": "8",
  "۹": "9",
};

function normalizeDigits(value: string): string {
  return value
    .replace(/[٠-٩۰-۹]/g, (digit) => arabicDigits[digit] ?? digit)
    .replace(/٫/g, ".")
    .replace(/٬/g, ",");
}

function cleanText(value: string): string {
  return normalizeDigits(value).replace(/\s+/g, " ").trim();
}

function optionalText(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const cleaned = cleanText(value);
  return cleaned.length > 0 ? cleaned : null;
}

function parsePriceCents(value: unknown): number | null {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0) return null;
    const cents = Math.round(value * 100);
    return cents <= 100_000_000 ? cents : null;
  }

  if (typeof value !== "string") return null;
  let text = normalizeDigits(value).trim();
  if (!text) return null;
  text = text.replace(/[^\d.,-]/g, "");
  if (!text || text.includes("-")) return null;
  if (text.includes(",") && text.includes(".")) {
    text = text.replace(/,/g, "");
  } else if (text.includes(",")) {
    const parts = text.split(",");
    text = parts.length === 2 && parts[1].length <= 2 ? `${parts[0]}.${parts[1]}` : text.replace(/,/g, "");
  }
  const amount = Number(text);
  if (!Number.isFinite(amount) || amount < 0) return null;
  const cents = Math.round(amount * 100);
  return cents <= 100_000_000 ? cents : null;
}

const rawMenuItemSchema = z.object({
  name: z.unknown().optional(),
  description: z.unknown().optional(),
  price: z.unknown().optional(),
  priceCents: z.unknown().optional(),
});

const rawMenuSectionSchema = z.object({
  title: z.unknown().optional(),
  items: z.unknown().optional(),
});

const rawMenuSchema = z.object({
  name: z.unknown().optional(),
  restaurantName: z.unknown().optional(),
  restaurant: z.unknown().optional(),
  currency: z.unknown().optional(),
  sections: z.unknown().optional(),
});

function unwrapMenuPayload(parsed: unknown): unknown {
  if (
    parsed &&
    typeof parsed === "object" &&
    !Array.isArray(parsed) &&
    "menu" in parsed
  ) {
    const nested = (parsed as { menu?: unknown }).menu;
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      return nested;
    }
  }
  return parsed;
}

function normalizeMenuPayload(parsed: unknown): OcrMenuPage {
  const root = rawMenuSchema.safeParse(unwrapMenuPayload(parsed));
  if (!root.success) {
    throw new Error("The scan result was not in the expected format.");
  }

  const rawCurrency =
    typeof root.data.currency === "string" ? root.data.currency.trim() : "";
  const currency =
    rawCurrency && isValidCurrency(rawCurrency)
      ? rawCurrency.toUpperCase()
      : null;

  const rawSections = Array.isArray(root.data.sections)
    ? root.data.sections
    : [];

  const sections: OcrMenuPage["sections"] = [];
  for (const rawSection of rawSections) {
    const sectionParsed = rawMenuSectionSchema.safeParse(rawSection);
    if (!sectionParsed.success) continue;
    const title =
      optionalText(
        typeof sectionParsed.data.title === "string"
          ? sectionParsed.data.title
          : null,
      ) ?? "Other";
    const rawItems = Array.isArray(sectionParsed.data.items)
      ? sectionParsed.data.items
      : [];
    const items: OcrMenuPage["sections"][number]["items"] = [];

    for (const rawItem of rawItems) {
      const itemParsed = rawMenuItemSchema.safeParse(rawItem);
      if (!itemParsed.success) continue;
      const name = optionalText(
        typeof itemParsed.data.name === "string" ? itemParsed.data.name : null,
      );
      if (!name) continue;
      const priceValue =
        itemParsed.data.price !== undefined
          ? itemParsed.data.price
          : itemParsed.data.priceCents;
      const priceCents = parsePriceCents(priceValue);
      items.push({
        name,
        description: optionalText(
          typeof itemParsed.data.description === "string"
            ? itemParsed.data.description
            : null,
        ),
        priceCents,
      });
    }

    if (items.length > 0) {
      sections.push({ title, items });
    }
  }

  return {
    name: optionalText(
      typeof root.data.name === "string" ? root.data.name : null,
    ),
    restaurantName:
      optionalText(
        typeof root.data.restaurantName === "string"
          ? root.data.restaurantName
          : null,
      ) ??
      optionalText(
        typeof root.data.restaurant === "string" ? root.data.restaurant : null,
      ),
    currency,
    sections,
  };
}

function extractJson(text: string): unknown {
  const trimmed = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        throw new Error("The scan result could not be read as JSON.");
      }
    }
    throw new Error("The scan result could not be read as JSON.");
  }
}

const OCR_PROMPT = `You are extracting a restaurant or cafe menu from one photo into strict JSON.
The menu may be Arabic, English, or mixed. Read right-to-left layouts correctly.
Preserve item and section names in their original language and script. Do not translate them.
Normalize Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩) to Western digits (0123456789).
Return prices as numbers in major currency units, not cents (for example 120 or 120.50), or null when no price is visible or the price is unclear.
Only include items that are actually visible. Group items into their visible sections. If no section heading is visible, use a fitting short heading.
For currency, return a valid 3-letter ISO code (for example EGP, SAR, USD) only when it is clear; otherwise null.
If a name or restaurant name is not visible, use null.

Return only this JSON object and no markdown:
{
  "name": string | null,
  "restaurantName": string | null,
  "currency": string | null,
  "sections": [
    {
      "title": string,
      "items": [
        {
          "name": string,
          "description": string | null,
          "price": number | null
        }
      ]
    }
  ]
}`;

type ImagePayload = {
  mimeType: string;
  base64: string;
  dataUrl: string;
};

function parseImageDataUrl(dataUrl: string): ImagePayload {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(
    dataUrl,
  );
  if (!match) {
    throw new Error("Unsupported image format.");
  }
  return {
    mimeType: match[1] === "image/jpg" ? "image/jpeg" : match[1],
    base64: match[2].replace(/\s/g, ""),
    dataUrl,
  };
}

class ProviderError extends Error {
  constructor(
    message: string,
    readonly retryable = true,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 45_000,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

function uniqueModels(configured: string | undefined, fallbacks: string[]) {
  return Array.from(
    new Set([...(configured ? [configured] : []), ...fallbacks]),
  );
}

async function errorMessageFromResponse(response: Response): Promise<string> {
  const text = await response.text().catch(() => "");
  if (!text) return "";
  try {
    const data = JSON.parse(text) as {
      error?:
        | string
        | {
            message?: string;
            metadata?: { raw?: string; provider_name?: string };
          };
      message?: string;
    };
    if (typeof data.error === "string") return data.error;
    if (data.error) {
      const message =
        typeof data.error.message === "string" ? data.error.message : "";
      const provider = data.error.metadata?.provider_name;
      const raw = data.error.metadata?.raw;
      const detail = provider && raw ? `${provider}: ${raw}` : raw || message;
      return detail || message;
    }
    if (typeof data.message === "string") return data.message;
  } catch {
    return text.slice(0, 300);
  }
  return "";
}

async function callGeminiModel(
  image: ImagePayload,
  apiKey: string,
  model: string,
  timeoutMs: number,
): Promise<string> {
  let response: Response;
  try {
    response = await fetchWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  inline_data: {
                    mime_type: image.mimeType,
                    data: image.base64,
                  },
                },
                { text: OCR_PROMPT },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
      },
      timeoutMs,
    );
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new ProviderError("Gemini timed out.");
    }
    throw new ProviderError("Gemini request failed.");
  }

  if (!response.ok) {
    const detail = await errorMessageFromResponse(response);
    if (response.status === 401 || response.status === 403) {
      throw new ProviderError("Gemini rejected the API key.", false);
    }
    if (response.status === 429) {
      throw new ProviderError(
        "Gemini free quota or rate limit reached. Try again shortly.",
      );
    }
    throw new ProviderError(
      `Gemini could not scan this photo${detail ? `: ${detail}` : " (request failed)."}`,
    );
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const text = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("");
  if (!text) {
    throw new ProviderError("Gemini returned an empty scan result.");
  }
  return text;
}

async function callGemini(
  image: ImagePayload,
  apiKey: string,
  deadline: number,
): Promise<string> {
  const models = uniqueModels(process.env.GEMINI_MODEL?.trim(), [
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash",
  ]);
  let lastError: Error | null = null;
  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining <= 1500) break;
    try {
      return await callGeminiModel(
        image,
        apiKey,
        model,
        Math.min(30_000, remaining),
      );
    } catch (error) {
      const failure =
        error instanceof Error ? error : new Error("Gemini request failed.");
      lastError = failure;
      if (failure instanceof ProviderError && !failure.retryable) throw failure;
      console.error(`[menu-ocr] Gemini model ${model} failed:`, failure.message);
    }
  }
  throw lastError ?? new Error("Gemini timed out.");
}

async function callOpenRouterModel(
  image: ImagePayload,
  apiKey: string,
  model: string,
  timeoutMs: number,
): Promise<string> {
  let response: Response;
  try {
    response = await fetchWithTimeout(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
          "HTTP-Referer":
            process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000",
          "X-Title": "Breakroom",
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: OCR_PROMPT },
                { type: "image_url", image_url: { url: image.dataUrl } },
              ],
            },
          ],
        }),
      },
      timeoutMs,
    );
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new ProviderError("OpenRouter timed out.");
    }
    throw new ProviderError("OpenRouter request failed.");
  }

  if (!response.ok) {
    const detail = await errorMessageFromResponse(response);
    if (response.status === 401 || response.status === 403) {
      throw new ProviderError("OpenRouter rejected the API key.", false);
    }
    if (response.status === 429) {
      throw new ProviderError(
        "OpenRouter free quota or rate limit reached. Try again shortly.",
      );
    }
    throw new ProviderError(
      `OpenRouter could not scan this photo${detail ? `: ${detail}` : " (request failed)."}`,
    );
  }

  const data = (await response.json()) as {
    choices?: Array<{
      message?: {
        content?:
          | string
          | Array<{ type?: string; text?: string }>
          | null;
      };
    }>;
  };
  const content = data.choices?.[0]?.message?.content;
  const text = Array.isArray(content)
    ? content.map((part) => part.text ?? "").join("")
    : content ?? "";
  if (!text) {
    throw new ProviderError("OpenRouter returned an empty scan result.");
  }
  return text;
}

async function callOpenRouter(
  image: ImagePayload,
  apiKey: string,
  deadline: number,
): Promise<string> {
  const models = uniqueModels(process.env.OPENROUTER_MODEL?.trim(), [
    "google/gemma-4-31b-it:free",
    "nvidia/nemotron-3.5-super-vl:free",
    "google/gemma-4-26b-a4b-it:free",
  ]);
  let lastError: Error | null = null;
  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining <= 1500) break;
    try {
      return await callOpenRouterModel(
        image,
        apiKey,
        model,
        Math.min(25_000, remaining),
      );
    } catch (error) {
      const failure =
        error instanceof Error ? error : new Error("OpenRouter request failed.");
      lastError = failure;
      if (failure instanceof ProviderError && !failure.retryable) throw failure;
      console.error(
        `[menu-ocr] OpenRouter model ${model} failed:`,
        failure.message,
      );
    }
  }
  throw lastError ?? new Error("OpenRouter timed out.");
}

type OcrProvider = {
  name: string;
  run: (image: ImagePayload, deadline: number) => Promise<string>;
};

export async function extractMenuFromImage(
  imageDataUrl: string,
): Promise<OcrMenuPage> {
  const image = parseImageDataUrl(imageDataUrl);
  const geminiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_AI_STUDIO_API_KEY?.trim() ||
    "";
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim() || "";
  const requested = process.env.MENU_OCR_PROVIDER?.trim().toLowerCase();

  const geminiProvider: OcrProvider | null = geminiKey
    ? {
        name: "Gemini",
        run: (payload, deadline) => callGemini(payload, geminiKey, deadline),
      }
    : null;
  const openRouterProvider: OcrProvider | null = openRouterKey
    ? {
        name: "OpenRouter",
        run: (payload, deadline) =>
          callOpenRouter(payload, openRouterKey, deadline),
      }
    : null;

  let providers: OcrProvider[];
  if (requested === "openrouter") {
    providers = [openRouterProvider, geminiProvider].filter(
      (provider): provider is OcrProvider => provider !== null,
    );
  } else {
    providers = [geminiProvider, openRouterProvider].filter(
      (provider): provider is OcrProvider => provider !== null,
    );
  }

  if (providers.length === 0) {
    throw new MenuOcrConfigError(
      "Menu scanning is not configured. Add GEMINI_API_KEY or OPENROUTER_API_KEY to your environment.",
    );
  }

  const deadline = Date.now() + 55_000;
  let lastError: Error | null = null;
  for (const provider of providers) {
    if (deadline - Date.now() <= 1500) {
      lastError = new Error("Menu scanning timed out. Try again.");
      break;
    }
    try {
      const text = await provider.run(image, deadline);
      return normalizeMenuPayload(extractJson(text));
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        lastError = new Error("Menu scanning timed out. Try again.");
      } else {
        lastError =
          error instanceof Error
            ? error
            : new Error(`${provider.name} could not scan this photo.`);
      }
      console.error(`[menu-ocr] ${provider.name} failed:`, lastError.message);
    }
  }

  throw lastError ?? new Error("Menu scanning failed.");
}
