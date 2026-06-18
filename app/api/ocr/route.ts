import { NextRequest, NextResponse } from 'next/server';
import { ImageAnnotatorClient } from '@google-cloud/vision';
import type { TextBlock, BoundingBox } from '@/lib/ocr/provider';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];

export async function POST(req: NextRequest) {
  const secret = process.env.APP_SECRET;
  if (secret && req.headers.get('x-app-secret') !== secret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get('image') as File | null;

  if (!file) {
    return NextResponse.json({ error: 'No image provided' }, { status: 400 });
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json({ error: 'Unsupported image type' }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'Image too large (max 10 MB)' }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  let client: ImageAnnotatorClient;
  try {
    // Supports GOOGLE_APPLICATION_CREDENTIALS (JSON path) or
    // GOOGLE_CREDENTIALS_JSON (raw JSON string for Vercel).
    if (process.env.GOOGLE_CREDENTIALS_JSON) {
      const credentials = JSON.parse(process.env.GOOGLE_CREDENTIALS_JSON);
      client = new ImageAnnotatorClient({ credentials });
    } else {
      client = new ImageAnnotatorClient();
    }
  } catch {
    return NextResponse.json({ error: 'Vision client init failed — check your API key setup' }, { status: 500 });
  }

  const [result] = await client.documentTextDetection({
    image: { content: buffer },
    imageContext: { languageHints: ['zh-Hans', 'zh-Hant'] },
  });
  const pages = result.fullTextAnnotation?.pages ?? [];

  const blocks: TextBlock[] = [];

  for (const page of pages) {
    const imgW = page.width ?? 1;
    const imgH = page.height ?? 1;

    for (const block of page.blocks ?? []) {
      const verts = block.boundingBox?.vertices ?? [];
      if (verts.length < 4) continue;

      const xs = verts.map((v: { x?: number | null; y?: number | null }) => v.x ?? 0);
      const ys = verts.map((v: { x?: number | null; y?: number | null }) => v.y ?? 0);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const maxX = Math.max(...xs);
      const maxY = Math.max(...ys);

      // Collect text from all paragraphs/words/symbols in this block
      let text = '';
      for (const para of block.paragraphs ?? []) {
        for (const word of para.words ?? []) {
          for (const sym of word.symbols ?? []) {
            text += sym.text ?? '';
          }
        }
      }

      if (!text.trim()) continue;

      const bb: BoundingBox = {
        x: minX / imgW,
        y: minY / imgH,
        width: (maxX - minX) / imgW,
        height: (maxY - minY) / imgH,
      };

      blocks.push({ text, boundingBox: bb });
    }
  }

  return NextResponse.json({ blocks, imageWidth: pages[0]?.width, imageHeight: pages[0]?.height });
}
