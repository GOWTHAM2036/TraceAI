import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { isGeminiConfigured } from "@/lib/env";
import { analyzeItemImage } from "@/lib/gemini/client";
import type {
  ApiResponse,
  ReportType,
  VisualAnalysisResult,
} from "@/types/traceai";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const MAX_BASE64_LENGTH = 4_200_000; // ~3 MB binary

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

  if (!isGeminiConfigured()) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "GEMINI_NOT_CONFIGURED",
          message:
            "GEMINI_API_KEY is not configured. Visual analysis is unavailable.",
        },
      } satisfies ApiResponse<null>,
      { status: 503 }
    );
  }

  let body: { imageDataUrl?: string; reportType?: ReportType };
  try {
    body = (await request.json()) as {
      imageDataUrl?: string;
      reportType?: ReportType;
    };
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: { code: "INVALID_JSON", message: "Request body must be valid JSON." },
      } satisfies ApiResponse<null>,
      { status: 400 }
    );
  }

  const raw = body.imageDataUrl?.trim();
  if (!raw) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Please provide an uploaded image to analyze.",
        },
      } satisfies ApiResponse<null>,
      { status: 400 }
    );
  }

  const match = raw.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INVALID_IMAGE_FORMAT",
          message: "Image must be a base64-encoded JPEG, PNG, or WebP data URL.",
        },
      } satisfies ApiResponse<null>,
      { status: 400 }
    );
  }

  const mimeType = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  const base64Data = match[2];

  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "UNSUPPORTED_IMAGE_TYPE",
          message: "Unsupported image format. Please upload JPEG, PNG, or WebP.",
        },
      } satisfies ApiResponse<null>,
      { status: 400 }
    );
  }

  if (base64Data.length > MAX_BASE64_LENGTH) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "IMAGE_TOO_LARGE",
          message: "Image is too large. Please upload an image under 3 MB.",
        },
      } satisfies ApiResponse<null>,
      { status: 413 }
    );
  }

  try {
    const result = await analyzeItemImage(base64Data, mimeType, body.reportType);
    return NextResponse.json({
      success: true,
      data: result,
    } satisfies ApiResponse<VisualAnalysisResult>);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to analyze image with Gemini.";
    return NextResponse.json(
      {
        success: false,
        error: { code: "GEMINI_VISION_ERROR", message },
      } satisfies ApiResponse<null>,
      { status: 500 }
    );
  }
}
