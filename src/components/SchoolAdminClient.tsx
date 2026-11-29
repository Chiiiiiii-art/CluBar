'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Download } from 'lucide-react';
import { formatTaipeiDate } from '@/lib/academic-year';
import { CLUB_HEALTH_FLAG_LABELS, EVALUATION_STATUS_LABELS } from '@/lib/constants';
import type { ClubHealthRow, EvaluationRow } from '@/lib/services/school-console';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Notice,
  PageHeader,
  Tabs,
  buttonClasses,
  controlClasses,
  tabPanelProps,
  useConfirm,
} from '@/components/ui';

type Tab = 'clubs' | 'evaluations';

const dateOr = (iso: string | null) => (iso ? formatTaipeiDate(iso) : '無紀錄');

function statusTone(status: string) {
  if (status === 'approved') return 'success' as const;
  if (status === 'revision_requested') return 'danger' as const;
  if (status === 'submitted' || status === 'under_review') return 'warning' as const;
  return 'neutral' as const;
}

export function SchoolAdminClient({
  universityName,
  clubs,
  evaluations,
}: {
  universityName: string;
  clubs: ClubHealthRow[];
  evaluations: EvaluationRow[];
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>('clubs');
  const [onlyFlagged, setOnlyFlagged] = useState(true);
  const [revisionFor, setRevisionFor] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const flaggedCount = clubs.filter((c) => c.flags.length > 0).length;
  const shown = onlyFlagged ? clubs.filter((c) => c.flags.length > 0) : clubs;
  const pendingCount = evaluations.filter((e) => e.status === 'submitted' || e.status === 'under_review').length;

  async function review(id: string, action: 'approve' | 'request_revision') {
    if (action === 'approve') {
      const ok = await confirm({
        title: '確定通過這筆評鑑送件？',
        description: '通過後社團會收到通知，之後不能再改回審核中。',
        confirmLabel: '通過',
        tone: 'primary',
      });
      if (!ok) return;
    }
    setBusy(id);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/school/evaluations/${id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, comment: action === 'request_revision' ? comment : undefined }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || '送出失敗，請再試一次。');
      setMsg(action === 'approve' ? '已通過，社團會收到通知。' : '已請社團補件，社團會收到你的留言。');
      setRevisionFor(null);
      setComment('');
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : '送出失敗，請再試一次。');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="學校社團後台" description={`${universityName}課外活動承辦專用`} />

      <Tabs<Tab>
        label="學校後台分頁"
        idPrefix="school"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'clubs', label: `社團狀態（需追蹤 ${flaggedCount}）` },
          { id: 'evaluations', label: `評鑑送件（待審 ${pendingCount}）` },
        ]}
      />

      {msg && <Notice tone="success">{msg}</Notice>}
      {err && <Notice tone="danger">{err}</Notice>}

      {tab === 'clubs' && (
        <section {...tabPanelProps('school', 'clubs')} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-fg">
              <input
                type="checkbox"
                checked={onlyFlagged}
                onChange={(e) => setOnlyFlagged(e.target.checked)}
                className="h-5 w-5"
              />
              只看需要追蹤的社團
            </label>
            <a href="/api/admin/school/clubs/export" className={buttonClasses({ variant: 'secondary', size: 'md' })}>
              <Download className="h-4 w-4" aria-hidden="true" />
              下載全部（CSV，可用 Excel 開）
            </a>
          </div>
          <p className="text-sm text-fg-muted">
            「60 天沒有動態」看的是社團在平台上最後一次發文或辦活動；「本學年尚未換屆」看的是 8 月 1 日之後有沒有完成交接。
          </p>

          {shown.length === 0 ? (
            <EmptyState title="目前沒有需要追蹤的社團" description="取消勾選上方選項，可以看全部社團。" />
          ) : (
            <ul className="divide-y-2 divide-line rounded-2xl border-2 border-line bg-surface">
              {shown.map((c) => (
                <li key={c.clubId} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <Link href={`/clubs/${c.slug}`} className="inline-flex min-h-11 items-center font-bold text-fg hover:underline">
                      {c.name}
                    </Link>
                    <p className="text-sm text-fg-muted">
                      {c.categoryLabel} · 最近動態 {dateOr(c.lastActivityAt)} · 最近換屆 {dateOr(c.lastHandoverAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {c.flags.length === 0 ? (
                      <Badge tone="success">正常</Badge>
                    ) : (
                      c.flags.map((f) => (
                        <Badge key={f} tone="warning">
                          {CLUB_HEALTH_FLAG_LABELS[f]}
                        </Badge>
                      ))
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === 'evaluations' && (
        <section {...tabPanelProps('school', 'evaluations')} className="space-y-4">
          {evaluations.length === 0 ? (
            <EmptyState title="還沒有社團送出評鑑" description="社團在管理頁按「送給課外組」後，會出現在這裡。" />
          ) : (
            <ul className="space-y-3">
              {evaluations.map((e) => {
                const reviewable = e.status === 'submitted' || e.status === 'under_review';
                return (
                  <li key={e.id}>
                    <Card className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-display text-lg font-bold text-fg">{e.clubName}</h2>
                        <Badge tone={statusTone(e.status)}>{EVALUATION_STATUS_LABELS[e.status] ?? e.status}</Badge>
                      </div>
                      <p className="text-sm text-fg-muted">
                        評鑑期間 {e.periodStart} ～ {e.periodEnd} · 更新於 {formatTaipeiDate(e.updatedAt)}
                      </p>
                      {e.reviewComment && <p className="text-sm text-fg-secondary">你的留言：{e.reviewComment}</p>}
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href={`/clubs/${e.clubSlug}/evaluation/print`}
                          className={buttonClasses({ variant: 'secondary', size: 'md' })}
                        >
                          看評鑑報告
                        </Link>
                        {reviewable && (
                          <>
                            <Button loading={busy === e.id} onClick={() => review(e.id, 'approve')}>
                              通過
                            </Button>
                            <Button
                              variant="secondary"
                              onClick={() => {
                                setRevisionFor(revisionFor === e.id ? null : e.id);
                                setComment('');
                              }}
                            >
                              請補件
                            </Button>
                          </>
                        )}
                      </div>
                      {revisionFor === e.id && (
                        <form
                          className="space-y-2"
                          onSubmit={(ev) => {
                            ev.preventDefault();
                            review(e.id, 'request_revision');
                          }}
                        >
                          <label htmlFor={`rev-${e.id}`} className="block text-sm font-bold text-fg-body">
                            要請社團補什麼？（至少 5 個字）
                          </label>
                          <textarea
                            id={`rev-${e.id}`}
                            value={comment}
                            onChange={(ev) => setComment(ev.target.value)}
                            maxLength={500}
                            className={`${controlClasses} min-h-24 w-full py-2.5`}
                          />
                          <Button
                            type="submit"
                            variant="secondary"
                            disabled={comment.trim().length < 5}
                            loading={busy === e.id}
                          >
                            送出補件通知
                          </Button>
                        </form>
                      )}
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
