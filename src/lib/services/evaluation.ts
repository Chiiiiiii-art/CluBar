import { and, desc, eq, gte, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  clubArchiveFiles,
  clubEvents,
  clubHandoverNotes,
  clubMemberships,
  clubs,
  coClubLinks,
  eventAlbumPhotos,
  eventRsvps,
  posts,
  universities,
  users,
} from '@/db/schema';
import { ARCHIVE_CATEGORY_LABELS, CLUB_CATEGORIES, LEARNING_HOURS_LABELS, POST_KIND_LABELS } from '@/lib/constants';
import { AppError } from '@/lib/errors';

export function getDefaultEvaluationWindow(now = new Date()): {
  fromDate: string;
  toDate: string;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(now);

  const year = Number(parts.find((p) => p.type === 'year')?.value ?? now.getFullYear());
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? now.getMonth() + 1);

  const startYear = month <= 5 ? year - 1 : year;
  const endYear = startYear + 1;
  return {
    fromDate: `${startYear}-05-01`,
    toDate: `${endYear}-05-31`,
  };
}

export interface EvaluationPack {
  club: {
    id: string;
    slug: string;
    name: string;
    category: string;
    university_name: string;
    university_short_name: string;
  };
  period: {
    from_date: string;
    to_date: string;
  };
  generated_at: string;
  active_officers: {
    display_name: string;
    role: string;
    title: string | null;
  }[];
  events: {
    id: string;
    short_code: string;
    title: string;
    starts_at: string | null;
    location_text: string;
    learning_hours_category: string;
    learning_hours_count: number;
    going_count: number;
    attended_count: number;
    is_co_hosted: boolean;
    partner_or_host_club: string | null;
  }[];
  posts: {
    id: string;
    post_kind: string;
    headline: string;
    published_at: string | null;
  }[];
  album_photos: {
    id: string;
    event_id: string;
    caption: string | null;
    preview_url: string;
    created_at: string;
  }[];
  archive_files: {
    id: string;
    category: string;
    title: string;
    occurred_on: string;
    mime_type: string;
    size_bytes: number;
  }[];
  latest_pitfall_note: {
    venue_tips: string;
    hours_and_deadlines: string;
    contacts_and_vendors: string;
  } | null;
}

export async function buildClubEvaluationPack(params: {
  clubId: string;
  fromDate?: string;
  toDate?: string;
}): Promise<EvaluationPack> {
  const defaults = getDefaultEvaluationWindow();
  const fromDate = params.fromDate || defaults.fromDate;
  const toDate = params.toDate || defaults.toDate;
  const fromTs = new Date(`${fromDate}T00:00:00+08:00`);
  const toTs = new Date(`${toDate}T23:59:59+08:00`);

  const [clubRow] = await db
    .select({
      club: clubs,
      university: universities,
    })
    .from(clubs)
    .innerJoin(universities, eq(clubs.universityId, universities.id))
    .where(eq(clubs.id, params.clubId))
    .limit(1);

  if (!clubRow) {
    throw new AppError(404, 'CLUB_NOT_FOUND', '找不到指定社團。');
  }

  const officers = await db
    .select({
      displayName: users.displayName,
      role: clubMemberships.role,
      title: clubMemberships.title,
    })
    .from(clubMemberships)
    .innerJoin(users, eq(clubMemberships.userId, users.id))
    .where(
      and(
        eq(clubMemberships.clubId, params.clubId),
        isNull(clubMemberships.endedAt),
        inArray(clubMemberships.role, ['owner', 'editor'])
      )
    );

  // Owned events flagged for evaluation
  const ownedEvents = await db
    .select()
    .from(clubEvents)
    .where(
      and(
        eq(clubEvents.clubId, params.clubId),
        eq(clubEvents.includeInEvaluation, true),
        or(
          and(gte(clubEvents.startsAt, fromTs), lte(clubEvents.startsAt, toTs)),
          and(
            isNull(clubEvents.startsAt),
            gte(clubEvents.createdAt, fromTs),
            lte(clubEvents.createdAt, toTs)
          )
        )
      )
    )
    .orderBy(desc(clubEvents.startsAt), desc(clubEvents.createdAt));

  // Co-hosted events where this club accepted partnership and enabled partnerIncludeEval
  const coHostedPartnerLinks = await db
    .select({
      link: coClubLinks,
      event: clubEvents,
      hostClubName: clubs.name,
    })
    .from(coClubLinks)
    .innerJoin(clubEvents, eq(coClubLinks.targetId, clubEvents.id))
    .innerJoin(clubs, eq(coClubLinks.hostClubId, clubs.id))
    .where(
      and(
        eq(coClubLinks.targetType, 'event'),
        eq(coClubLinks.partnerClubId, params.clubId),
        eq(coClubLinks.status, 'accepted'),
        eq(coClubLinks.partnerIncludeEval, true),
        or(
          and(gte(clubEvents.startsAt, fromTs), lte(clubEvents.startsAt, toTs)),
          and(
            isNull(clubEvents.startsAt),
            gte(clubEvents.createdAt, fromTs),
            lte(clubEvents.createdAt, toTs)
          )
        )
      )
    );

  // Also check accepted co-hosts on owned events for co-host display
  const ownedEventIds = ownedEvents.map((e) => e.id);
  const ownedCoHosts =
    ownedEventIds.length > 0
      ? await db
          .select({
            targetId: coClubLinks.targetId,
            partnerName: clubs.name,
          })
          .from(coClubLinks)
          .innerJoin(clubs, eq(coClubLinks.partnerClubId, clubs.id))
          .where(
            and(
              eq(coClubLinks.targetType, 'event'),
              inArray(coClubLinks.targetId, ownedEventIds),
              eq(coClubLinks.status, 'accepted')
            )
          )
      : [];

  const allEventIds = Array.from(
    new Set([...ownedEventIds, ...coHostedPartnerLinks.map((c) => c.event.id)])
  );

  const rsvpCountsMap = new Map<string, { going: number; attended: number }>();
  if (allEventIds.length > 0) {
    const rsvpAgg = await db
      .select({
        eventId: eventRsvps.eventId,
        goingCount: sql<number>`count(*) filter (where ${eventRsvps.status} = 'going')::int`,
        attendedCount: sql<number>`count(*) filter (where ${eventRsvps.attended} = true)::int`,
      })
      .from(eventRsvps)
      .where(inArray(eventRsvps.eventId, allEventIds))
      .groupBy(eventRsvps.eventId);

    for (const row of rsvpAgg) {
      rsvpCountsMap.set(row.eventId, {
        going: row.goingCount,
        attended: row.attendedCount,
      });
    }
  }

  const evalEvents: EvaluationPack['events'] = [
    ...ownedEvents.map((e) => {
      const counts = rsvpCountsMap.get(e.id) ?? { going: 0, attended: 0 };
      const partner = ownedCoHosts.find((c) => c.targetId === e.id)?.partnerName ?? null;
      return {
        id: e.id,
        short_code: e.shortCode,
        title: e.title,
        starts_at: e.startsAt?.toISOString() ?? null,
        location_text: e.locationText,
        learning_hours_category: e.learningHoursCategory,
        learning_hours_count: Number(e.learningHoursCount || 0),
        going_count: counts.going,
        attended_count: counts.attended,
        is_co_hosted: Boolean(partner),
        partner_or_host_club: partner,
      };
    }),
    ...coHostedPartnerLinks.map(({ event: e, hostClubName }) => {
      const counts = rsvpCountsMap.get(e.id) ?? { going: 0, attended: 0 };
      return {
        id: e.id,
        short_code: e.shortCode,
        title: e.title,
        starts_at: e.startsAt?.toISOString() ?? null,
        location_text: e.locationText,
        learning_hours_category: e.learningHoursCategory,
        learning_hours_count: Number(e.learningHoursCount || 0),
        going_count: counts.going,
        attended_count: counts.attended,
        is_co_hosted: true,
        partner_or_host_club: hostClubName,
      };
    }),
  ];

  // Posts flagged for evaluation
  const evalPosts = await db
    .select()
    .from(posts)
    .where(
      and(
        eq(posts.clubId, params.clubId),
        eq(posts.includeInEvaluation, true),
        eq(posts.status, 'published'),
        gte(posts.publishedAt, fromTs),
        lte(posts.publishedAt, toTs)
      )
    )
    .orderBy(desc(posts.publishedAt));

  // Album photos flagged for evaluation (owned or co-hosted events)
  const evalPhotos =
    allEventIds.length > 0
      ? await db
          .select()
          .from(eventAlbumPhotos)
          .where(
            and(
              inArray(eventAlbumPhotos.eventId, allEventIds),
              eq(eventAlbumPhotos.includeInEvaluation, true),
              inArray(eventAlbumPhotos.status, ['approved_album', 'featured_stream'])
            )
          )
          .orderBy(desc(eventAlbumPhotos.createdAt))
      : [];

  // Private archive files metadata index
  const archiveRows = await db
    .select()
    .from(clubArchiveFiles)
    .where(
      and(
        eq(clubArchiveFiles.clubId, params.clubId),
        gte(clubArchiveFiles.occurredOn, fromDate),
        lte(clubArchiveFiles.occurredOn, toDate)
      )
    )
    .orderBy(desc(clubArchiveFiles.occurredOn));

  const [latestNote] = await db
    .select()
    .from(clubHandoverNotes)
    .where(eq(clubHandoverNotes.clubId, params.clubId))
    .orderBy(desc(clubHandoverNotes.createdAt))
    .limit(1);

  return {
    club: {
      id: clubRow.club.id,
      slug: clubRow.club.slug,
      name: clubRow.club.name,
      category: clubRow.club.category,
      university_name: clubRow.university.name,
      university_short_name: clubRow.university.shortName,
    },
    period: {
      from_date: fromDate,
      to_date: toDate,
    },
    generated_at: new Date().toISOString(),
    active_officers: officers.map((o) => ({
      display_name: o.displayName,
      role: o.role,
      title: o.title,
    })),
    events: evalEvents,
    posts: evalPosts.map((p) => ({
      id: p.id,
      post_kind: p.postKind,
      headline: p.headline,
      published_at: p.publishedAt?.toISOString() ?? null,
    })),
    album_photos: evalPhotos.map((ph) => ({
      id: ph.id,
      event_id: ph.eventId,
      caption: ph.caption,
      preview_url: ph.previewUrl,
      created_at: ph.createdAt.toISOString(),
    })),
    archive_files: archiveRows.map((f) => ({
      id: f.id,
      category: f.archiveCategory,
      title: f.title,
      occurred_on: f.occurredOn,
      mime_type: f.mimeType,
      size_bytes: f.sizeBytes,
    })),
    latest_pitfall_note: latestNote
      ? {
          venue_tips: latestNote.venueTips,
          hours_and_deadlines: latestNote.hoursAndDeadlines,
          contacts_and_vendors: latestNote.contactsAndVendors,
        }
      : null,
  };
}

export function renderEvaluationMarkdown(pack: EvaluationPack): string {
  const lines: string[] = [
    `# ${pack.club.university_name} ${pack.club.name} — 社團評鑑暨活動成果報告`,
    ``,
    `- 評鑑區間：${pack.period.from_date} ～ ${pack.period.to_date}`,
    `- 匯出時間：${pack.generated_at}`,
    `- 認證幹部：${
      pack.active_officers
        .map((o) => `${o.display_name}${o.title ? `（${o.title}）` : ''}`)
        .join('、') || '（無紀錄）'
    }`,
    ``,
    `## 一、年度活動辦理實績（共 ${pack.events.length} 場）`,
    ``,
  ];

  if (pack.events.length === 0) {
    lines.push('（此區間尚無勾選納入評鑑之活動）', '');
  } else {
    pack.events.forEach((ev, idx) => {
      const hoursStr =
        ev.learning_hours_category !== 'none' && ev.learning_hours_count > 0
          ? `｜${LEARNING_HOURS_LABELS[ev.learning_hours_category as keyof typeof LEARNING_HOURS_LABELS] ?? ev.learning_hours_category} ${ev.learning_hours_count} 小時`
          : '';
      const coStr = ev.is_co_hosted
        ? `（Co-Club 共辦：${ev.partner_or_host_club ?? '友社'}）`
        : '';
      lines.push(
        `${idx + 1}. **${ev.title}** ${coStr}`,
        `   - 時間：${ev.starts_at ?? '未排定'}｜地點：${ev.location_text}`,
        `   - 參與：報名 ${ev.going_count} 人／實到簽到 ${ev.attended_count} 人${hoursStr}`
      );
    });
    lines.push('');
  }

  lines.push(`## 二、精選日常紀錄與作品精華（共 ${pack.posts.length} 篇）`, '');
  if (pack.posts.length === 0) {
    lines.push('（尚無勾選納入評鑑之成果貼文）', '');
  } else {
    pack.posts.forEach((p, idx) => {
      const kindLabel =
        POST_KIND_LABELS[p.post_kind as keyof typeof POST_KIND_LABELS]?.label ?? p.post_kind;
      lines.push(`${idx + 1}. [${kindLabel}] ${p.headline}（${p.published_at ?? '未標記'}）`);
    });
    lines.push('');
  }

  lines.push(
    `## 三、活動精選影像紀錄（共 ${pack.album_photos.length} 張）`,
    '',
    ...pack.album_photos.map(
      (ph, idx) => `${idx + 1}. ${ph.caption || '活動現場紀實'}（${ph.created_at}）`
    ),
    ''
  );

  lines.push(`## 四、社團內部檔案與財產會議清冊（共 ${pack.archive_files.length} 份）`, '');
  if (pack.archive_files.length === 0) {
    lines.push('（尚無此區間內之內部評鑑歸檔檔案）', '');
  } else {
    pack.archive_files.forEach((f, idx) => {
      lines.push(
        `${idx + 1}. [${ARCHIVE_CATEGORY_LABELS[f.category] ?? f.category}] ${f.title}（發生日：${f.occurred_on}，${Math.round(
          f.size_bytes / 1024
        )} KB）`
      );
    });
    lines.push('');
  }

  if (pack.latest_pitfall_note) {
    lines.push(
      `## 五、社團傳承與行政避雷備忘錄`,
      '',
      `- **場地申請技巧**：${pack.latest_pitfall_note.venue_tips || '無'}`,
      `- **時數認證／經費核銷死線**：${pack.latest_pitfall_note.hours_and_deadlines || '無'}`,
      `- **關鍵窗口與廠商**：${pack.latest_pitfall_note.contacts_and_vendors || '無'}`,
      ''
    );
  }

  const outline = buildEvaluationOutline(pack);
  lines.push('', '## 五、報告摘要草稿（依平台紀錄自動產生，請再修改）', '', ...outline.summary);
  if (outline.missing.length) lines.push('', '### 送出前還缺', '', ...outline.missing.map((m) => `- ${m}`));
  lines.push('', '## 六、10 分鐘簡報大綱', '');
  outline.slides.forEach((sl, i) => {
    lines.push(`${i + 1}. **${sl.title}**`, ...sl.bullets.map((b) => `   - ${b}`));
  });

  return lines.join('\n');
}

export interface EvaluationOutline {
  summary: string[];
  missing: string[];
  slides: { title: string; bullets: string[] }[];
}

const REQUIRED_ARCHIVE: Record<string, string> = {
  meeting_minutes: '會議記錄',
  finance_ledger: '經費收支核銷',
  equipment_inventory: '財產器材清冊',
};

/**
 * Draft report summary, a list of missing evidence and a 10-minute slide outline, built only from
 * records already in the pack (no AI), so officers edit instead of writing from scratch.
 */
export function buildEvaluationOutline(pack: EvaluationPack, now = new Date()): EvaluationOutline {
  const ev = pack.events;
  const attended = ev.reduce((n, e) => n + e.attended_count, 0);
  const coHosted = ev.filter((e) => e.is_co_hosted);
  const hourEvents = ev.filter((e) => e.learning_hours_category !== 'none' && e.learning_hours_count > 0);
  const totalHours = hourEvents.reduce((n, e) => n + e.learning_hours_count, 0);
  const works = pack.posts.filter((p) => p.post_kind === 'wip_work');
  const kinds = new Set(pack.archive_files.map((f) => f.category));

  const summary = [
    `${pack.period.from_date} 至 ${pack.period.to_date}，${pack.club.name}共辦理 ${ev.length} 場活動，累計出席 ${attended} 人次。`,
    coHosted.length
      ? `其中 ${coHosted.length} 場與${[...new Set(coHosted.map((e) => e.partner_or_host_club).filter(Boolean))].join('、')}共同辦理。`
      : null,
    hourEvents.length ? `${hourEvents.length} 場活動提供學習時數，合計 ${totalHours} 小時。` : null,
    pack.posts.length ? `對外發表 ${pack.posts.length} 篇紀錄，其中 ${works.length} 篇為社員作品。` : null,
    pack.active_officers.length
      ? `現任幹部 ${pack.active_officers.length} 人：${pack.active_officers.map((o) => o.title || o.display_name).join('、')}。`
      : null,
  ].filter((s): s is string => Boolean(s));

  const missing = [
    ...Object.entries(REQUIRED_ARCHIVE)
      .filter(([k]) => !kinds.has(k))
      .map(([, label]) => `尚未上傳「${label}」`),
    ev.length === 0 ? '評鑑期間沒有任何活動紀錄' : null,
    ev.some((e) => e.attended_count === 0 && e.going_count > 0 && e.starts_at !== null && new Date(e.starts_at) < now) ? '有活動已報名但沒有簽到紀錄，請補簽到或說明' : null,
    pack.album_photos.length === 0 ? '沒有活動照片可放進簡報' : null,
    !pack.latest_pitfall_note ? '沒有交接備忘錄（組織運作項目常會問）' : null,
  ].filter((s): s is string => Boolean(s));

  const top = [...ev].sort((a, b) => b.attended_count - a.attended_count).slice(0, 3);
  const slides = [
    { title: `${pack.club.name}：一年在做什麼（1 分鐘）`, bullets: [`${CLUB_CATEGORIES[pack.club.category as keyof typeof CLUB_CATEGORIES]?.label ?? ''}性社團`, summary[0]] },
    { title: '組織與幹部（1 分鐘）', bullets: pack.active_officers.map((o) => `${o.title || (o.role === 'owner' ? '社長' : '幹部')}：${o.display_name}`) },
    {
      title: '代表活動（4 分鐘）',
      bullets: top.map((e) => `${e.title}（${(e.starts_at ?? '').slice(0, 10)}，出席 ${e.attended_count} 人）`),
    },
    {
      title: '成果與作品（2 分鐘）',
      bullets: works.slice(0, 4).map((p) => p.headline).concat(coHosted.length ? [`跨社合作 ${coHosted.length} 場`] : []),
    },
    {
      title: '資源管理與傳承（1 分鐘）',
      bullets: [
        `已歸檔：${[...kinds].map((k) => ARCHIVE_CATEGORY_LABELS[k] ?? k).join('、') || '無'}`,
        pack.latest_pitfall_note ? '已留交接備忘錄（場地、時數、廠商窗口）' : '交接備忘錄待補',
      ],
    },
    { title: '下一年度目標（1 分鐘）', bullets: ['（請幹部填寫 2–3 項具體目標）'] },
  ].map((s) => ({ ...s, bullets: s.bullets.filter(Boolean).length ? s.bullets.filter(Boolean) : ['（待補）'] }));

  return { summary, missing, slides };
}
