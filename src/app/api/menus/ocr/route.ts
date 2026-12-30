import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import {
  extractMenuFromImage,
  MenuOcrConfigError,
} from "@/lib/ocr/menu-ocr";

export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = z.object({
  imageDataUrl: z.string().min(30).max(10_000_000),
  pageNumber: z.number().int().min(1).max(50).optional(),
  totalPages: z.number().int().min(1).max(50).optional(),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (
    !parsed.success ||
    !/^data:image\/(?:jpeg|jpg|png|webp);base64,/.test(
      parsed.data.imageDataUrl,
    )
  ) {
    return NextResponse.json(
      { error: "Choose a JPG, PNG, or WebP menu photo." },
      { status: 400 },
    );
  }

  try {
    const menu = await extractMenuFromImage(parsed.data.imageDataUrl);
    return NextResponse.json({ menu });
  } catch (error) {
    if (error instanceof MenuOcrConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    const message =
      error instanceof Error
        ? error.message
        : "Menu scanning failed. Try again.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
