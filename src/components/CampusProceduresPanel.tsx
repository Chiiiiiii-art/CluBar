'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronRight, ExternalLink, MinusCircle, PenLine, Plus, Trash2 } from 'lucide-react';
import { formatTaipeiDate } from '@/lib/academic-year';
import type { ClubProceduresView, ProcedureDTO, ProcedureTipDTO } from '@/lib/services/campus-procedures';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Notice,
  Select,
  Skeleton,
  Textarea,
  buttonClasses,
  useConfirm,
} from '@/components/ui';
import { apiJson } from '@/components/collab/CollabShared';

const PHASES = [
  { id: 'start', label: '學期初' },
  { id: 'mid', label: '學期中' },
  { id: 'end', label: '學期末' },
] as const;

const TIP_MAX = 300;

export function CampusProceduresPanel({
  slug,
  universityName,
  canWrite,
}: {
  slug: string;
  universityName: string;
  canWrite: boolean;
}) {
  const [view, setView] = useState<ClubProceduresView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setView(await apiJson<ClubProceduresView>(`/api/clubs/${slug}/procedures`));
      setLoadError(null);
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loadError) return <Notice tone="danger">{loadError}</Notice>;
  if (!view) {
    return (
      <div className="space-y-3" aria-busy="true">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  const total = view.procedures.length;
  const handledCount = view.procedures.filter((p) => p.done_this_term).length;

  return (
    <div className="space-y-6">
      <Card className="space-y-2">
        <h2 className="font-display text-base font-bold text-fg">{universityName}社團的行政流程</h2>
        <p className="text-sm text-fg-body">學校規定社團要辦的事，照學期排好。辦好按一下，下一屆就知道辦到哪。</p>
        <p className="text-sm font-bold text-fg">
          {view.now.term_label} {view.now.phase_label}
          {total > 0 && `・辦好 ${handledCount}／${total} 件`}
        </p>
      </Card>

      {/* 目前階段放最前面並展開；其他階段收合，手機上不用先滑過不相關的事。 */}
      {[...PHASES]
        .sort((a, b) => Number(b.id === view.now.phase) - Number(a.id === view.now.phase))
        .map((phase) => {
          const items = view.procedures.filter((p) => p.phase === phase.id);
          const isNow = view.now.phase === phase.id;
          const list =
            items.length === 0 ? (
              <p className="text-sm text-fg-muted">這個階段還沒有流程。</p>
            ) : (
              items.map((p) => (
                <ProcedureCard key={p.id} slug={slug} procedure={p} canWrite={canWrite} onChanged={load} />
              ))
            );
          if (isNow) {
            return (
              <section key={phase.id} aria-labelledby={`proc-phase-${phase.id}`} className="space-y-3">
                <h3
                  id={`proc-phase-${phase.id}`}
                  className="flex items-center gap-2 font-display text-base font-bold text-fg"
                >
                  {phase.label}
                  <Badge tone="accent">現在</Badge>
                </h3>
                {list}
              </section>
            );
          }
          const handled = items.filter((p) => p.done_this_term).length;
          return (
            <details key={phase.id} className="group space-y-3">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border-2 border-fg bg-surface px-4 py-2 font-display text-base font-bold text-fg [&::-webkit-details-marker]:hidden">
                <ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" aria-hidden="true" />
                {phase.label}
                <span className="text-sm font-normal text-fg-muted">
                  {items.length} 件・辦好 {handled}
                </span>
                <span className="ml-auto text-sm font-normal text-fg-muted group-open:hidden">展開</span>
              </summary>
              {list}
            </details>
          );
        })}

      {canWrite && <AddProcedureForm slug={slug} onAdded={load} />}

      {view.school_notes.length > 0 && (
        <Card className="space-y-3">
          <h3 className="font-display text-base font-bold text-fg">同校學長姐的交接便條</h3>
          <p className="text-sm text-fg-muted">其他社團交接時分享的經驗。</p>
          {view.school_notes.map((n) => (
            <div key={n.id} className="space-y-1 rounded-xl bg-surface-subtle p-4 text-sm text-fg-secondary">
              <p className="font-bold text-fg">{formatTaipeiDate(n.created_at)}</p>
              {n.venue_tips && <p>場地與器材：{n.venue_tips}</p>}
              {n.hours_and_deadlines && <p>時數與期限：{n.hours_and_deadlines}</p>}
              {n.contacts_and_vendors && <p>廠商與窗口：{n.contacts_and_vendors}</p>}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

function ProcedureCard({
  slug,
  procedure: p,
  canWrite,
  onChanged,
}: {
  slug: string;
  procedure: ProcedureDTO;
  canWrite: boolean;
  onChanged: () => Promise<void>;
}) {
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tipOpen, setTipOpen] = useState(false);
  const [justDone, setJustDone] = useState(false);
  const [draft, setDraft] = useState('');
  const [tipError, setTipError] = useState<string | null>(null);
  const tipRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (tipOpen) tipRef.current?.focus();
  }, [tipOpen]);

  async function setStatus(status: 'done' | 'skipped' | 'open') {
    setBusy(true);
    setError(null);
    try {
      await apiJson(`/api/clubs/${slug}/procedures/${p.id}/progress`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      await onChanged();
      setJustDone(status === 'done');
      setTipOpen(status === 'done');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submitTip(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setTipError(null);
    try {
      await apiJson(`/api/clubs/${slug}/procedures/${p.id}/tips`, {
        method: 'POST',
        body: JSON.stringify({ body: draft }),
      });
      await onChanged();
      setDraft('');
      setTipOpen(false);
      setJustDone(false);
    } catch (err) {
      setTipError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function removeTip(tip: ProcedureTipDTO) {
    const ok = await confirm({
      title: '刪除這則提醒？',
      description: '刪除後同校社團和下一屆都看不到這則提醒。',
      confirmLabel: '刪除提醒',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await apiJson(`/api/clubs/${slug}/procedure-tips/${tip.id}`, { method: 'DELETE' });
      await onChanged();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <h4 className="font-display text-base font-bold text-fg">{p.title}</h4>
          <p className="text-sm text-fg-muted">
            {p.office || '承辦單位還沒有人補上'}
            {p.last_done && `・上次 ${p.last_done.term}・${formatTaipeiDate(p.last_done.at)}`}
          </p>
          {p.done_this_term && (
            <p className="text-sm text-fg-muted">
              {p.done_this_term.by_name} 在 {formatTaipeiDate(p.done_this_term.at)} 更新
            </p>
          )}
        </div>
        {p.done_this_term &&
          (p.done_this_term.skipped ? (
            <Badge tone="neutral">這學期不用辦</Badge>
          ) : (
            <Badge tone="success" icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}>
              已辦好
            </Badge>
          ))}
      </div>

      {p.how_to ? (
        <p className="whitespace-pre-line text-sm leading-relaxed text-fg-body">{p.how_to}</p>
      ) : (
        <p className="text-sm text-fg-muted">還沒有人寫步驟。辦過的人可以寫一句提醒。</p>
      )}

      {p.url && (
        <a
          href={p.url}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClasses({ variant: 'ghost', size: 'sm' })}
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          開啟承辦網站
        </a>
      )}

      {p.tips.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-bold text-fg">辦過的人提醒你</p>
          <ul className="space-y-2">
            {p.tips.map((t) => (
              <li key={t.id} className="flex items-start gap-2 rounded-xl bg-surface-subtle p-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-line text-fg-body">{t.body}</p>
                  <p className="mt-1 text-fg-muted">
                    {t.from_my_club ? '本社' : '同校幹部'}・{formatTaipeiDate(t.created_at)}
                  </p>
                </div>
                {t.mine && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void removeTip(t)}
                    aria-label={`刪除提醒：${t.body.slice(0, 12)}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {error && <Notice tone="danger">{error}</Notice>}

      {canWrite && (
        <div className="flex flex-wrap gap-2">
          {p.done_this_term ? (
            <Button variant="ghost" size="sm" loading={busy} onClick={() => void setStatus('open')}>
              {p.done_this_term.skipped ? '改成要辦' : '改成還沒辦'}
            </Button>
          ) : (
            <>
              <Button variant="secondary" size="sm" loading={busy} onClick={() => void setStatus('done')}>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                辦好了
              </Button>
              <Button variant="secondary" size="sm" disabled={busy} onClick={() => void setStatus('skipped')}>
                <MinusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                這學期不用辦
              </Button>
            </>
          )}
          {!tipOpen && (
            <Button variant="secondary" size="sm" onClick={() => setTipOpen(true)}>
              <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
              寫提醒給下一屆
            </Button>
          )}
        </div>
      )}

      {canWrite && tipOpen && (
        <form onSubmit={submitTip} className="space-y-2">
          <Field
            label={justDone ? '有什麼要注意的？寫給下一屆（選填）' : '寫提醒給下一屆'}
            hint="其他社團看不到你的名字和社名。"
            error={tipError}
          >
            {(props) => (
              <Textarea
                {...props}
                ref={tipRef}
                rows={2}
                maxLength={TIP_MAX}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="例如：報帳單要附活動照片，課外組收件到下午四點"
              />
            )}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" size="sm" loading={busy} disabled={draft.trim().length < 2}>
              送出提醒
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setTipOpen(false);
                setJustDone(false);
              }}
            >
              {justDone ? '沒有要提醒的' : '先不寫'}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

function AddProcedureForm({ slug, onAdded }: { slug: string; onAdded: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<'start' | 'mid' | 'end'>('start');
  const [title, setTitle] = useState('');
  const [office, setOffice] = useState('');
  const [url, setUrl] = useState('');
  const [howTo, setHowTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        新增流程
      </Button>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiJson(`/api/clubs/${slug}/procedures`, {
        method: 'POST',
        body: JSON.stringify({ phase, title, office, url: url || null, how_to: howTo }),
      });
      setTitle('');
      setOffice('');
      setUrl('');
      setHowTo('');
      setOpen(false);
      await onAdded();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <form onSubmit={submit} className="space-y-4">
        <h3 className="font-display text-base font-bold text-fg">新增一個同校流程</h3>
        <p className="text-sm text-fg-muted">新增後，同校所有社團的幹部都會看到這一項。</p>
        <Field label="什麼時候要辦（必填）">
          {(props) => (
            <Select {...props} value={phase} onChange={(e) => setPhase(e.target.value as typeof phase)}>
              {PHASES.map((ph) => (
                <option key={ph.id} value={ph.id}>
                  {ph.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="流程名稱（必填）">
          {(props) => (
            <Input
              {...props}
              required
              minLength={2}
              maxLength={60}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：活動保險申請"
            />
          )}
        </Field>
        <Field label="承辦單位（選填）">
          {(props) => (
            <Input {...props} maxLength={60} value={office} onChange={(e) => setOffice(e.target.value)} placeholder="例如：學務處課外活動組" />
          )}
        </Field>
        <Field label="承辦網站（選填）">
          {(props) => (
            <Input {...props} type="url" maxLength={500} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
          )}
        </Field>
        <Field label="怎麼做（選填）" hint="去哪裡、填什麼、要多久。">
          {(props) => <Textarea {...props} rows={3} maxLength={1200} value={howTo} onChange={(e) => setHowTo(e.target.value)} />}
        </Field>
        {error && <Notice tone="danger">{error}</Notice>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary" loading={busy}>
            新增流程
          </Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            取消新增
          </Button>
        </div>
      </form>
    </Card>
  );
}
