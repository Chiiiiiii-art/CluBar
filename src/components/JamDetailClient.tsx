'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Download, ExternalLink, Gift } from 'lucide-react';
import { formatTaipeiDateTime } from '@/lib/academic-year';
import type { JamDetail } from '@/lib/services/jams';
import { MarkdownView } from '@/components/MarkdownView';
import { ShareButton } from '@/components/ShareButton';
import { Badge, Button, ButtonLink, Card, Notice, controlClasses } from '@/components/ui';
import { CollabNeedPanel } from '@/components/collab/CollabShared';

interface Viewer {
  isLoggedIn: boolean;
  isCampusVerified: boolean;
  isHostOfficer: boolean;
}

async function postJson(url: string, body: unknown): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error?.message || '送出失敗，請再試一次。');
}

const labelCls = 'block text-sm font-bold text-fg-body';
const inputCls = `${controlClasses} min-h-11 w-full`;

export function JamDetailClient({ jam, viewer }: { jam: JamDetail; viewer: Viewer }) {
  const router = useRouter();
  const here = `/together/jams/${jam.id}`;
  const [teamName, setTeamName] = useState(jam.viewer.team_name ?? '');
  const [share, setShare] = useState(jam.viewer.share_with_sponsor);
  const [title, setTitle] = useState(jam.viewer.entry?.title ?? '');
  const [workUrl, setWorkUrl] = useState(jam.viewer.entry?.work_url ?? '');
  const [description, setDescription] = useState(jam.viewer.entry?.description ?? '');
  const [busy, setBusy] = useState<'join' | 'entry' | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function run(kind: 'join' | 'entry', fn: () => Promise<void>, done: string) {
    setBusy(kind);
    setErr(null);
    setMsg(null);
    try {
      await fn();
      setMsg(done);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : '送出失敗，請再試一次。');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/together"
        className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-fg-muted hover:text-fg"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        回一起聚
      </Link>

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">#{jam.domain_name}</Badge>
          {!jam.is_open && <Badge>已截止</Badge>}
        </div>
        <h1 className="font-display text-2xl font-black leading-snug text-fg sm:text-3xl">{jam.title}</h1>
        <p className="text-fg-secondary">{jam.summary}</p>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-bold text-fg-muted">主辦</dt>
            <dd>
              <Link
                href={`/clubs/${jam.host_club.slug}`}
                className="inline-flex min-h-11 items-center font-semibold text-fg hover:underline"
              >
                {jam.host_club.university_short_name} {jam.host_club.name}
              </Link>
            </dd>
          </div>
          <div>
            <dt className="font-bold text-fg-muted">時間</dt>
            <dd className="flex min-h-11 items-center font-mono tabular-nums">
              {jam.starts_at ? `${formatTaipeiDateTime(jam.starts_at)} ～ ` : ''}
              {formatTaipeiDateTime(jam.deadline_at)} 截止
            </dd>
          </div>
          <div>
            <dt className="font-bold text-fg-muted">合作方式</dt>
            <dd>{jam.collab_format}</dd>
          </div>
          {jam.needed_roles.length > 0 && (
            <div>
              <dt className="font-bold text-fg-muted">歡迎的專長</dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {jam.needed_roles.map((r) => (
                  <Badge key={r}>{r}</Badge>
                ))}
              </dd>
            </div>
          )}
        </dl>
        <ShareButton label="分享這場 Jam" url={here} title={jam.title} text={jam.summary} variant="secondary" />
      </header>

      {jam.sponsor && (
        <Card className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="warning">贊助</Badge>
            {jam.sponsor.url ? (
              <a
                href={jam.sponsor.url}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="inline-flex min-h-11 items-center gap-1 font-bold text-fg hover:underline"
              >
                {jam.sponsor.name}
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            ) : (
              <span className="font-bold text-fg">{jam.sponsor.name}</span>
            )}
          </div>
          {jam.sponsor.prize_note && (
            <p className="flex items-start gap-2 text-sm text-fg-secondary">
              <Gift className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {jam.sponsor.prize_note}
            </p>
          )}
        </Card>
      )}

      {jam.brief_md && (
        <Card className="space-y-2">
          <h2 className="font-display text-lg font-bold text-fg">題目說明</h2>
          <MarkdownView content={jam.brief_md} />
        </Card>
      )}

      {msg && <Notice tone="success">{msg}</Notice>}
      {err && <Notice tone="danger">{err}</Notice>}

      <Card className="space-y-4">
        <h2 className="font-display text-lg font-bold text-fg">{jam.viewer.joined ? '你的報名' : '報名參加'}</h2>
        {!viewer.isLoggedIn ? (
          <ButtonLink href={`/login?callbackUrl=${encodeURIComponent(here)}`}>登入後報名</ButtonLink>
        ) : !viewer.isCampusVerified ? (
          <ButtonLink href={`/me?returnTo=${encodeURIComponent(here)}`} variant="secondary">
            先驗證學校信箱
          </ButtonLink>
        ) : !jam.is_open && !jam.viewer.joined ? (
          <p className="text-sm text-fg-muted">這場 Jam 已經截止報名。</p>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              run(
                'join',
                () =>
                  postJson(`/api/together/jams/${jam.id}/join`, {
                    team_name: teamName || null,
                    share_with_sponsor: share,
                  }),
                jam.viewer.joined ? '已更新。' : '報名成功！'
              );
            }}
          >
            <div className="space-y-1.5">
              <label htmlFor="jam-team" className={labelCls}>
                隊名（選填）
              </label>
              <input
                id="jam-team"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                maxLength={40}
                className={inputCls}
              />
            </div>
            {jam.sponsor && (
              <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm text-fg">
                <input
                  type="checkbox"
                  checked={share}
                  onChange={(e) => setShare(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0"
                />
                <span>
                  讓贊助單位看到我的姓名、學校、信箱和作品連結（活動結束後由主辦社團提供）。不勾也可以參加，之後隨時能改。
                </span>
              </label>
            )}
            <Button type="submit" loading={busy === 'join'} variant={jam.viewer.joined ? 'secondary' : 'primary'}>
              {jam.viewer.joined ? '更新報名' : '報名'}
            </Button>
          </form>
        )}
      </Card>

      {jam.viewer.joined && jam.is_open && (
        <Card className="space-y-4">
          <h2 className="font-display text-lg font-bold text-fg">{jam.viewer.entry ? '更新作品' : '交作品'}</h2>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              run(
                'entry',
                () =>
                  postJson(`/api/together/jams/${jam.id}/entries`, {
                    title,
                    work_url: workUrl.trim(),
                    description,
                    team_name: teamName || null,
                  }),
                '作品已送出，截止前都可以更新。'
              );
            }}
          >
            <div className="space-y-1.5">
              <label htmlFor="jam-entry-title" className={labelCls}>
                作品標題
              </label>
              <input
                id="jam-entry-title"
                required
                minLength={3}
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="jam-entry-url" className={labelCls}>
                作品連結
              </label>
              <input
                id="jam-entry-url"
                type="url"
                required
                value={workUrl}
                onChange={(e) => setWorkUrl(e.target.value)}
                aria-describedby="jam-entry-url-hint"
                className={inputCls}
              />
              <p id="jam-entry-url-hint" className="text-sm text-fg-muted">
                請貼 https 開頭的網址，例如 itch.io、GitHub、YouTube。
              </p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="jam-entry-desc" className={labelCls}>
                一句話介紹（選填）
              </label>
              <textarea
                id="jam-entry-desc"
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={`${controlClasses} min-h-24 w-full py-2.5`}
              />
            </div>
            <Button type="submit" loading={busy === 'entry'}>
              {jam.viewer.entry ? '更新作品' : '送出作品'}
            </Button>
          </form>
        </Card>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-fg">作品牆</h2>
        {jam.entries.length === 0 ? (
          <p className="text-sm text-fg-muted">還沒有人交作品。</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {jam.entries.map((e) => (
              <li key={e.id}>
                <a
                  href={e.work_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tactile-card block h-full min-h-11 rounded-2xl bg-surface p-4 hover:bg-surface-subtle"
                >
                  <p className="font-bold text-fg">{e.title}</p>
                  {e.team_name && <p className="text-sm text-fg-muted">{e.team_name}</p>}
                  {e.description && <p className="mt-2 text-sm text-fg-secondary">{e.description}</p>}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {viewer.isHostOfficer && (
        <Card className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fg">找合作夥伴</h2>
          <CollabNeedPanel
            club={{ id: jam.host_club.id, slug: jam.host_club.slug, name: jam.host_club.name }}
            targetType="together_jam"
            targetId={jam.id}
            targetTitle={jam.title}
            allowOpenCall
          />
        </Card>
      )}

      {viewer.isHostOfficer && jam.sponsor && (
        <Card className="space-y-2">
          <h2 className="font-display text-lg font-bold text-fg">給贊助單位的名單</h2>
          <p className="text-sm text-fg-muted">只包含勾選同意的參加者，下載紀錄會留存。</p>
          <a
            href={`/api/together/jams/${jam.id}/sponsor-export`}
            className="inline-flex min-h-11 items-center gap-2 font-semibold text-fg hover:underline"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            下載名單（CSV）
          </a>
        </Card>
      )}
    </div>
  );
}
