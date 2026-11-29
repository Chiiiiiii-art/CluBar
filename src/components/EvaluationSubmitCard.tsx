'use client';

import { useCallback, useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { formatTaipeiDate } from '@/lib/academic-year';
import { EVALUATION_STATUS_LABELS } from '@/lib/constants';
import { Badge, Button, Card, Notice, useConfirm } from '@/components/ui';

interface Submission {
  status: string;
  review_comment: string | null;
  updated_at: string;
}

/** Officer side of the school evaluation hand-in (plan Part B, Task B3). */
export function EvaluationSubmitCard({ slug }: { slug: string }) {
  const confirm = useConfirm();
  const [sub, setSub] = useState<Submission | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/clubs/${slug}/evaluation/submit`);
    const json = await res.json().catch(() => ({}));
    setSub(res.ok ? (json.submission ?? null) : null);
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  async function submit() {
    const ok = await confirm({
      title: '把評鑑報告送給課外組？',
      description: '課外組會看到你們目前的評鑑報告內容。送出後在審核完成前不能再送一次。',
      confirmLabel: '送出',
      tone: 'primary',
    });
    if (!ok) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/clubs/${slug}/evaluation/submit`, { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || '送出失敗，請再試一次。');
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : '送出失敗，請再試一次。');
    } finally {
      setBusy(false);
    }
  }

  const status = sub?.status ?? 'draft';
  const canSubmit = status === 'draft' || status === 'revision_requested';
  const reason =
    status === 'approved'
      ? '課外組已通過，這個評鑑期間不用再送。'
      : status === 'submitted' || status === 'under_review'
        ? '已經送出，等課外組審核完再看結果。'
        : null;

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-sm font-bold text-fg">送給課外組</h3>
        {sub !== undefined && <Badge>{EVALUATION_STATUS_LABELS[status] ?? status}</Badge>}
      </div>
      {sub?.review_comment && (
        <Notice tone={status === 'revision_requested' ? 'warning' : 'info'} title="課外組留言">
          {sub.review_comment}
        </Notice>
      )}
      {sub && <p className="text-sm text-fg-muted">上次更新：{formatTaipeiDate(sub.updated_at)}</p>}
      {err && <Notice tone="danger">{err}</Notice>}
      {canSubmit ? (
        <Button variant="secondary" onClick={submit} loading={busy} disabled={sub === undefined}>
          <Send className="h-4 w-4" aria-hidden="true" />
          {status === 'revision_requested' ? '補件後重新送出' : '送給課外組'}
        </Button>
      ) : (
        reason && <p className="text-sm text-fg-secondary">{reason}</p>
      )}
    </Card>
  );
}
