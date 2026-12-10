import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { getAuthenticatedUser } from "@/lib/auth";
import { ITEM_CATEGORIES } from "@/lib/constants";
import { getServerEnv, isGeminiConfigured } from "@/lib/env";
import { createGeminiClient } from "@/lib/gemini/client";
import type { ApiResponse, ItemCategory } from "@/types/traceai";

export interface AutoFillFields {
  title: string;
  category: ItemCategory;
  description: string;
  color: string;
  brand: string;
  distinctiveFeatures: string[];
  locationArea: string;
  locationLandmark: string;
}

const VALID_CATEGORIES = new Set(ITEM_CATEGORIES.map((c) => c.value));

const KNOWN_BRANDS = [
  "Apple",
  "Samsung",
  "Sony",
  "Dell",
  "HP",
  "Lenovo",
  "Asus",
  "Bose",
  "JBL",
  "Logitech",
  "Nike",
  "Adidas",
  "Herschel",
  "Fossil",
  "Casio",
  "Ray-Ban",
  "OnePlus",
  "Google",
  "Xiaomi",
];

const KNOWN_COLORS = [
  "Black",
  "White",
  "Silver",
  "Blue",
  "Red",
  "Gold",
  "Brown",
  "Green",
  "Gray",
  "Grey",
  "Pink",
  "Purple",
  "Yellow",
];

function fallbackParseSentence(sentence: string): AutoFillFields {
  const lower = sentence.toLowerCase();

  let category: ItemCategory = "other";
  if (
    /phone|iphone|galaxy|laptop|macbook|headphone|earbud|airpod|charger|watch|ipad|tablet|camera|mouse|usb/.test(
      lower
    )
  ) {
    category = "electronics";
  } else if (/id|passport|license|card|document|certificate|notebook|folder/.test(lower)) {
    category = "documents";
  } else if (/bag|backpack|purse|tote|luggage|briefcase|pouch/.test(lower)) {
    category = "bags";
  } else if (/key|keychain|lanyard|fob/.test(lower)) {
    category = "keys";
  } else if (/jacket|hoodie|coat|glass|sunglass|shirt|cap|hat|shoe/.test(lower)) {
    category = "clothing";
  } else if (/wallet|ring|bracelet|necklace|watch|umbrella|bottle/.test(lower)) {
    category = "accessories";
  }

  const brand =
    KNOWN_BRANDS.find((b) => lower.includes(b.toLowerCase())) ?? "";

  const foundColor =
    KNOWN_COLORS.find((c) => new RegExp(`\\b${c.toLowerCase()}\\b`).test(lower)) ??
    "";
  const color = foundColor === "Grey" ? "Silver" : foundColor;

  const locationMatch = sentence.match(
    /(?:near|at|in|by|outside|inside)\s+([A-Za-z0-9\s\-&']+?)(?=\s+(?:around|with|on|yesterday|today|this|last)|[,.]|$)/i
  );
  const locationArea = locationMatch ? locationMatch[1].trim() : "";

  const withMatch = sentence.match(/\bwith\s+([^,.]+)/i);
  const distinctiveFeatures = withMatch
    ? withMatch[1]
        .split(/\band\b|,/i)
        .map((s) => s.trim())
        .filter((s) => s.length > 1)
        .slice(0, 4)
    : [];

  const cleanTitle = sentence.trim().replace(/[.!?]+$/, "");
  const title =
    cleanTitle.length > 64 ? `${cleanTitle.slice(0, 61).trim()}...` : cleanTitle;

  return {
    title,
    category,
    description: sentence.trim(),
    color,
    brand,
    distinctiveFeatures,
    locationArea,
    locationLandmark: "",
  };
}

export async function POST(request: Request) {
  const { user, configured } = await getAuthenticatedUser(request);
  if (configured && !user) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "UNAUTHORIZED", message: "Authentication is required." },
      },
      { status: 401 }
    );
  }

  let body: { sentence?: string; reportType?: "lost" | "found" };
  try {
    body = (await request.json()) as {
      sentence?: string;
      reportType?: "lost" | "found";
    };
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: { code: "INVALID_JSON", message: "Request body must be valid JSON." },
      },
      { status: 400 }
    );
  }

  const sentence = body.sentence?.trim();
  if (!sentence) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Please enter a sentence describing the item.",
        },
      },
      { status: 400 }
    );
  }

  if (!isGeminiConfigured()) {
    const data = fallbackParseSentence(sentence);
    return NextResponse.json({ success: true, data } satisfies ApiResponse<AutoFillFields>);
  }

  const client = createGeminiClient();
  if (!client) {
    const data = fallbackParseSentence(sentence);
    return NextResponse.json({ success: true, data } satisfies ApiResponse<AutoFillFields>);
  }

  try {
    const { geminiModel } = getServerEnv();
    const prompt = [
      `Extract structured ${body.reportType ?? "lost/found"} item report fields from this single-sentence description.`,
      "Valid categories: electronics, documents, accessories, bags, keys, clothing, other.",
      "Keep `title` concise (3-8 words). Keep `distinctiveFeatures` as short phrases.",
      `Sentence: ${sentence}`,
    ].join("\n");

    const response = await client.models.generateContent({
      model: geminiModel,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            category: { type: Type.STRING },
            description: { type: Type.STRING },
            color: { type: Type.STRING },
            brand: { type: Type.STRING },
            distinctiveFeatures: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            locationArea: { type: Type.STRING },
            locationLandmark: { type: Type.STRING },
          },
          required: [
            "title",
            "category",
            "description",
            "color",
            "brand",
            "distinctiveFeatures",
            "locationArea",
            "locationLandmark",
          ],
        },
      },
    });

    const parsed = JSON.parse(response.text ?? "{}") as Partial<AutoFillFields>;
    const normalizedCategory: ItemCategory = VALID_CATEGORIES.has(
      parsed.category as ItemCategory
    )
      ? (parsed.category as ItemCategory)
      : fallbackParseSentence(sentence).category;

    const data: AutoFillFields = {
      title: parsed.title?.trim() || fallbackParseSentence(sentence).title,
      category: normalizedCategory,
      description: parsed.description?.trim() || sentence,
      color: parsed.color?.trim() || "",
      brand: parsed.brand?.trim() || "",
      distinctiveFeatures: Array.isArray(parsed.distinctiveFeatures)
        ? parsed.distinctiveFeatures.map((s) => String(s).trim()).filter(Boolean)
        : [],
      locationArea: parsed.locationArea?.trim() || "",
      locationLandmark: parsed.locationLandmark?.trim() || "",
    };

    return NextResponse.json({ success: true, data } satisfies ApiResponse<AutoFillFields>);
  } catch {
    const data = fallbackParseSentence(sentence);
    return NextResponse.json({ success: true, data } satisfies ApiResponse<AutoFillFields>);
  }
}
