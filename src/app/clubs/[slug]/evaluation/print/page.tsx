import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db, isDatabaseConfigured } from '@/db';
import { clubs } from '@/db/schema';
import { getCurrentUser, requireClubArchiveAccess } from '@/lib/auth/guards';
import { ARCHIVE_CATEGORY_LABELS, LEARNING_HOURS_LABELS, POST_KIND_LABELS } from '@/lib/constants';
import { buildClubEvaluationPack, buildEvaluationOutline } from '@/lib/services/evaluation';
import { PrintTriggerButton } from '@/components/PrintTriggerButton';

export const dynamic = 'force-dynamic';

export default async function ClubEvaluationPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  if (!isDatabaseConfigured()) notFound();
  const { slug } = await params;
  const sp = await searchParams;

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/clubs/${slug}/evaluation/print`)}`);
  }

  const [club] = await db.select().from(clubs).where(eq(clubs.slug, slug)).limit(1);
  if (!club) notFound();

  try {
    await requireClubArchiveAccess(club.id);
  } catch {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-danger-200 bg-surface p-8 text-center">
        <h1 className="font-sans text-lg font-bold text-fg">無權檢視評鑑報告</h1>
        <p className="mt-2 text-sm text-fg-muted">
          僅社團現任幹部、歷屆校友、所屬校方授權管理人可檢視與列印評鑑檔案。
        </p>
      </div>
    );
  }

  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  const pack = await buildClubEvaluationPack({
    clubId: club.id,
    fromDate: sp.from && dateRe.test(sp.from) ? sp.from : undefined,
    toDate: sp.to && dateRe.test(sp.to) ? sp.to : undefined,
  });
  const outline = buildEvaluationOutline(pack);

  return (
    <div className="mx-auto max-w-4xl space-y-6 bg-surface p-6 sm:p-10 print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4 print:hidden">
        <Link
          href={`/clubs/${slug}/manage`}
          className="rounded-full border border-border-strong px-4 py-1.5 text-sm font-semibold text-fg-secondary"
        >
          ← 返回管理後台
        </Link>
        <div className="flex gap-2">
          <a
            href={`/api/clubs/${slug}/evaluation/export?format=markdown&from=${pack.period.from_date}&to=${pack.period.to_date}`}
            className="rounded-full border border-border-strong px-4 py-1.5 text-sm font-semibold text-fg-body"
          >
            下載 Markdown (.md)
          </a>
          <PrintTriggerButton />
        </div>
      </div>

      <header className="space-y-2 border-b-2 border-fg pb-4">
        <p className="text-sm font-semibold text-fg-muted">
          CluBar 社團評鑑暨學務歸檔彙整報告（正式列印版）
        </p>
        <h1 className="font-sans text-2xl font-bold text-fg">
          {pack.club.university_name} {pack.club.name}
        </h1>
        <p className="text-sm text-fg-secondary">
          統計期間：{pack.period.from_date} ～ {pack.period.to_date}｜現任核心團隊：
          {pack.active_officers
            .map((o) => `${o.display_name}${o.title ? `（${o.title}）` : ''}`)
            .join('、') || '無紀錄'}
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-fg">
          一、年度活動辦理與簽到實績（共 {pack.events.length} 場）
        </h2>
        {pack.events.length === 0 ? (
          <p className="text-sm text-fg-subtle">此時段內尚無勾選納入評鑑之活動。</p>
        ) : (
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border-strong bg-surface-subtle">
                <th className="p-2">活動名稱</th>
                <th className="p-2">時間／地點</th>
                <th className="p-2">共辦社團</th>
                <th className="p-2">報名／出席</th>
                <th className="p-2">學習時數</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {pack.events.map((ev) => (
                <tr key={ev.id}>
                  <td className="p-2 font-bold text-fg">{ev.title}</td>
                  <td className="p-2 text-fg-secondary">
                    {ev.starts_at ? ev.starts_at.slice(0, 10) : '未排定'} · {ev.location_text}
                  </td>
                  <td className="p-2 text-fg-secondary">
                    {ev.is_co_hosted ? ev.partner_or_host_club : '獨立主辦'}
                  </td>
                  <td className="p-2 text-fg-secondary">
                    {ev.going_count} / {ev.attended_count} 人
                  </td>
                  <td className="p-2 text-fg-secondary">
                    {ev.learning_hours_category !== 'none' && ev.learning_hours_count > 0
                      ? `${
                          LEARNING_HOURS_LABELS[
                            ev.learning_hours_category as keyof typeof LEARNING_HOURS_LABELS
                          ] ?? ev.learning_hours_category
                        } ${ev.learning_hours_count}h`
                      : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-fg">
          二、成果紀錄與日常瞬間精選（共 {pack.posts.length} 篇、相片 {pack.album_photos.length} 張）
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-fg-secondary">
          {pack.posts.map((p) => (
            <li key={p.id}>
              [{POST_KIND_LABELS[p.post_kind as keyof typeof POST_KIND_LABELS]?.label ?? p.post_kind}]
              {' '}{p.headline}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-fg">
          三、內部會議記錄與財產清冊（共 {pack.archive_files.length} 份）
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-fg-secondary">
          {pack.archive_files.map((f) => (
            <li key={f.id}>
              [{ARCHIVE_CATEGORY_LABELS[f.category] ?? f.category}] {f.title}（{f.occurred_on}，{Math.round(f.size_bytes / 1024)} KB）
            </li>
          ))}
        </ul>
      </section>

      {pack.latest_pitfall_note && (
        <section className="space-y-2 rounded-xl border border-line bg-surface-subtle p-4 text-sm">
          <h2 className="font-bold text-fg">四、社團交接重要備忘錄</h2>
          <p>場地申請提示：{pack.latest_pitfall_note.venue_tips || '無'}</p>
          <p>時數／核銷死線：{pack.latest_pitfall_note.hours_and_deadlines || '無'}</p>
          <p>關鍵聯絡窗口：{pack.latest_pitfall_note.contacts_and_vendors || '無'}</p>
        </section>
      )}

      <section className="space-y-3 rounded-xl border border-line p-4 text-sm">
        <h2 className="text-lg font-bold text-fg">五、報告摘要草稿（依平台紀錄自動產生，請再修改）</h2>
        {outline.summary.map((line) => (
          <p key={line}>{line}</p>
        ))}
        {outline.missing.length > 0 && (
          <div className="print:hidden">
            <h3 className="font-bold text-fg">送出前還缺</h3>
            <ul className="list-disc space-y-1 pl-5 text-fg-secondary">
              {outline.missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-xl border border-line p-4 text-sm">
        <h2 className="text-lg font-bold text-fg">六、10 分鐘簡報大綱</h2>
        <ol className="list-decimal space-y-2 pl-5">
          {outline.slides.map((slide) => (
            <li key={slide.title}>
              <p className="font-bold text-fg">{slide.title}</p>
              <ul className="list-disc pl-5 text-fg-secondary">
                {slide.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
