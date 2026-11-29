import { NextResponse } from 'next/server';
import { and, asc, eq, gt } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { clubs, interestDomains, togetherJams, universities } from '@/db/schema';
import { requireClubOfficer } from '@/lib/auth/guards';
import { AppError, handleApiError } from '@/lib/errors';
import { isSafeWorkUrl } from '@/lib/services/jams';
import { collabTagLabel } from '@/lib/collab';
import { collabTagSchema } from '@/lib/collab-schemas';
import { saveNeed } from '@/lib/services/collab';

const createJamSchema = z.object({
  host_club_id: z.string().uuid(),
  domain_id: z.string().uuid(),
  title: z.string().trim().min(3, '企劃主題至少 3 字').max(120),
  summary: z.string().trim().min(10, '企劃說明至少 10 字').max(800),
  target_schools_count: z.number().int().min(2).max(20).default(2),
  // SRS-COL-010: the gap is picked from fixed tags; needed_roles stays as their labels for old readers.
  need_tags: z.array(collabTagSchema).max(5, '這次缺什麼最多選 5 個').default([]),
  need_note: z.string().trim().max(80, '說明最多 80 字').default(''),
  needed_roles: z.array(z.string().trim().min(1).max(30)).max(6).optional(),
  collab_format: z.string().trim().min(2).max(40),
  deadline_at: z.string().datetime(),
  brief_md: z.string().trim().max(5000, '題目說明最多 5000 字').optional(),
  starts_at: z.string().datetime().optional().nullable(),
  sponsor_name: z.string().trim().max(60, '贊助單位名稱最多 60 字').optional().nullable(),
  sponsor_url: z
    .string()
    .trim()
    .refine((v) => v === '' || isSafeWorkUrl(v), '贊助單位連結請貼 https 開頭的網址')
    .optional()
    .nullable(),
  prize_note: z.string().trim().max(200, '獎品說明最多 200 字').optional().nullable(),
});

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const domainId = url.searchParams.get('domain_id');

    const conditions = [
      eq(togetherJams.status, 'open'),
      gt(togetherJams.deadlineAt, new Date()),
    ];
    if (domainId && z.string().uuid().safeParse(domainId).success) {
      conditions.push(eq(togetherJams.domainId, domainId));
    }

    const rows = await db
      .select({
        jam: togetherJams,
        domainName: interestDomains.nameZh,
        club: {
          id: clubs.id,
          slug: clubs.slug,
          name: clubs.name,
          uniShort: universities.shortName,
        },
      })
      .from(togetherJams)
      .innerJoin(interestDomains, eq(togetherJams.domainId, interestDomains.id))
      .innerJoin(clubs, eq(togetherJams.hostClubId, clubs.id))
      .innerJoin(universities, eq(clubs.universityId, universities.id))
      .where(and(...conditions))
      .orderBy(asc(togetherJams.deadlineAt))
      .limit(30);

    return NextResponse.json({
      jams: rows.map((r) => ({
        id: r.jam.id,
        title: r.jam.title,
        summary: r.jam.summary,
        domain_id: r.jam.domainId,
        domain_name: r.domainName,
        target_schools_count: r.jam.targetSchoolsCount,
        needed_roles: r.jam.neededRoles,
        collab_format: r.jam.collabFormat,
        deadline_at: r.jam.deadlineAt.toISOString(),
        sponsor_name: r.jam.sponsorName,
        host_club: {
          id: r.club.id,
          slug: r.club.slug,
          name: r.club.name,
          university_short_name: r.club.uniShort,
        },
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createJamSchema.parse(body);

    const { user, club } = await requireClubOfficer(parsed.host_club_id);

    const [domain] = await db
      .select({ id: interestDomains.id })
      .from(interestDomains)
      .where(eq(interestDomains.id, parsed.domain_id))
      .limit(1);
    if (!domain) throw new AppError(404, 'DOMAIN_NOT_FOUND', '找不到指定興趣領域。');

    const deadlineAt = new Date(parsed.deadline_at);
    if (deadlineAt <= new Date()) {
      throw new AppError(400, 'INVALID_DEADLINE', '招募截止日期必須在未來。');
    }

    const [created] = await db
      .insert(togetherJams)
      .values({
        hostClubId: club.id,
        domainId: domain.id,
        createdBy: user.id,
        title: parsed.title,
        summary: parsed.summary,
        targetSchoolsCount: parsed.target_schools_count,
        neededRoles: parsed.need_tags.length
          ? parsed.need_tags.map(collabTagLabel)
          : (parsed.needed_roles ?? []),
        collabFormat: parsed.collab_format,
        deadlineAt,
        briefMd: parsed.brief_md ?? '',
        startsAt: parsed.starts_at ? new Date(parsed.starts_at) : null,
        sponsorName: parsed.sponsor_name || null,
        sponsorUrl: parsed.sponsor_name && parsed.sponsor_url ? parsed.sponsor_url : null,
        prizeNote: parsed.sponsor_name && parsed.prize_note ? parsed.prize_note : null,
      })
      .returning();

    let candidates: Awaited<ReturnType<typeof saveNeed>>['candidates'] = [];
    if (parsed.need_tags.length > 0) {
      candidates = (
        await saveNeed({
          clubId: club.id,
          userId: user.id,
          targetType: 'together_jam',
          targetId: created.id,
          tags: parsed.need_tags,
          note: parsed.need_note,
        })
      ).candidates;
    }

    return NextResponse.json(
      {
        candidates,
        jam: {
          id: created.id,
          title: created.title,
          deadline_at: created.deadlineAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
