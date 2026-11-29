import { NextResponse } from 'next/server';
import { COLLAB_FORMATS, COLLAB_TAGS, COLLAB_TAG_CATEGORY_LABELS } from '@/lib/collab';

export function GET() {
  return NextResponse.json({
    tags: COLLAB_TAGS,
    categories: COLLAB_TAG_CATEGORY_LABELS,
    formats: COLLAB_FORMATS,
  });
}
