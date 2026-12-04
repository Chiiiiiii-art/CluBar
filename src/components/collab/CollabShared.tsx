'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Handshake, Users } from 'lucide-react';
import {
  COLLAB_LIMITS,
  COLLAB_TAGS,
  COLLAB_TAG_CATEGORY_LABELS,
  collabFormatLabel,
  collabTagLabel,
  type CollabTagCategory,
} from '@/lib/collab';
import {
  Badge,
  Button,
  Dialog,
  Field,
  FilterChip,
  Input,
  Notice,
  Select,
  Textarea,
} from '@/components/ui';

export interface CollabClubRef {
  id: string;
  slug: string;
  name: string;
  university_short_name: string;
}

export interface CollabProfileDTO {
  club: CollabClubRef;
  is_open: boolean;
  visibility: 'officers_only' | 'public';
  offer_tags: string[];
  offer_custom: string[];
  seek_tags: string[];
  formats: string[];
  available_from: string | null;
  available_until: string | null;
  pitch: string;
  showcase: { type: string; id: string; title: string; url: string }[];
  push_enabled: boolean;
  radar_opt_out?: boolean;
  updated_at: string;
}

export interface CandidateDTO {
  club: CollabClubRef;
  matched_tags: string[];
  reasons: string[];
  shared_member_count: number;
}

export interface ProposerClub {
  id: string;
  slug: string;
  name: string;
  shared_member_count?: number;
}

export async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json', ...(init.headers ?? {}) } : init?.headers,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const issue = json?.error?.details?.issues?.[0]?.message;
    throw new Error(issue || json?.error?.message || '系統暫時無法處理，請稍後再試。');
  }
  return json as T;
}

const CATEGORIES = Object.keys(COLLAB_TAG_CATEGORY_LABELS) as CollabTagCategory[];

/**
 * Multi-select over the fixed collab tag list (SRS-COL-002).
 * Shows the 6 categories first and opens one at a time, so no one faces 24 chips at once.
 * `custom` adds a free-text box for offers the list does not cover.
 */
export function TagPicker({
  label,
  value,
  onChange,
  max,
  hint,
  order,
  custom,
}: {
  label: string;
  value: string[];
  onChange: (next: string[]) => void;
  max: number;
  hint?: string;
  /** Tag slugs in display order; categories follow their first tag. */
  order?: string[] | null;
  custom?: { value: string[]; onChange: (next: string[]) => void };
}) {
  const [openCat, setOpenCat] = useState<CollabTagCategory | null>(null);
  const [draft, setDraft] = useState('');
  const full = value.length >= max;
  const rank = new Map((order ?? COLLAB_TAGS.map((t) => t.slug)).map((slug, i) => [slug, i]));
  const tagsOf = (cat: CollabTagCategory) =>
    COLLAB_TAGS.filter((t) => t.category === cat).sort(
      (a, b) => (rank.get(a.slug) ?? 99) - (rank.get(b.slug) ?? 99)
    );
  const cats = [...CATEGORIES].sort(
    (a, b) => (rank.get(tagsOf(a)[0].slug) ?? 99) - (rank.get(tagsOf(b)[0].slug) ?? 99)
  );
  const customFull = (custom?.value.length ?? 0) >= COLLAB_LIMITS.offerCustom;

  function addCustom() {
    const text = draft.trim().slice(0, COLLAB_LIMITS.offerCustomLength);
    if (!custom || !text || customFull || custom.value.includes(text)) return;
    custom.onChange([...custom.value, text]);
    setDraft('');
  }

  return (
    <fieldset className="space-y-3">
      <legend className="font-bold text-fg">{label}</legend>
      {hint && <p className="text-sm text-fg-muted">{hint}</p>}

      {(value.length > 0 || (custom?.value.length ?? 0) > 0) && (
        <div className="flex flex-wrap gap-2">
          {value.map((slug) => (
            <FilterChip key={slug} selected onClick={() => onChange(value.filter((v) => v !== slug))}>
              {collabTagLabel(slug)} ✕
            </FilterChip>
          ))}
          {custom?.value.map((c) => (
            <FilterChip key={c} selected onClick={() => custom.onChange(custom.value.filter((v) => v !== c))}>
              {c} ✕
            </FilterChip>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {cats.map((cat) => (
          <FilterChip
            key={cat}
            selected={false}
            aria-pressed={undefined}
            aria-expanded={openCat === cat}
            tintClass={openCat === cat ? 'bg-surface-sunken' : undefined}
            onClick={() => setOpenCat(openCat === cat ? null : cat)}
          >
            {COLLAB_TAG_CATEGORY_LABELS[cat]}
          </FilterChip>
        ))}
      </div>

      {openCat && (
        <div className="space-y-3 rounded-xl bg-surface-subtle p-3">
          <div className="flex flex-wrap gap-2">
            {tagsOf(openCat)
              .filter((t) => !value.includes(t.slug))
              .map((t) => (
                <FilterChip key={t.slug} selected={false} disabled={full} onClick={() => onChange([...value, t.slug])}>
                  ＋ {t.label}
                </FilterChip>
              ))}
          </div>
          {custom && (
            <div className="flex gap-2">
              <Input
                aria-label="其他，自己寫"
                placeholder="其他，自己寫"
                value={draft}
                maxLength={COLLAB_LIMITS.offerCustomLength}
                disabled={customFull}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustom();
                  }
                }}
              />
              <Button type="button" variant="secondary" disabled={!draft.trim() || customFull} onClick={addCustom}>
                加入
              </Button>
            </div>
          )}
        </div>
      )}
      {full && <p className="text-sm text-fg-muted">最多選 {max} 個。</p>}
    </fieldset>
  );
}

export function TagList({ prefix, tags }: { prefix?: string; tags: string[] }) {
  if (tags.length === 0) return null;
  return (
    <p className="text-sm text-fg-secondary">
      {prefix && <span className="font-bold text-fg">{prefix}</span>}
      {tags.map(collabTagLabel).join('、')}
    </p>
  );
}

/** Read-only body of a collab card. Shows tags as text only, never counts (SRS-COL-005). */
export function CollabProfileBody({ profile }: { profile: CollabProfileDTO }) {
  const period =
    profile.available_from || profile.available_until
      ? `${profile.available_from ?? '現在'} 到 ${profile.available_until ?? '不限'}`
      : null;
  return (
    <div className="space-y-2">
      {profile.pitch && <p className="text-base text-fg">{profile.pitch}</p>}
      <TagList prefix="能提供：" tags={profile.offer_tags} />
      <TagList prefix="在找：" tags={profile.seek_tags} />
      {profile.formats.length > 0 && (
        <p className="text-sm text-fg-secondary">
          <span className="font-bold text-fg">可以怎麼合作：</span>
          {profile.formats.map(collabFormatLabel).join('、')}
        </p>
      )}
      {period && (
        <p className="text-sm text-fg-secondary">
          <span className="font-bold text-fg">可合作期間：</span>
          {period}
        </p>
      )}
      {profile.showcase.length > 0 && (
        <div className="flex flex-wrap gap-x-3 text-sm">
          <span className="font-bold text-fg">代表作品：</span>
          {profile.showcase.map((s) => (
            <Link key={s.id} href={s.url} className="inline-flex min-h-11 items-center font-semibold text-brand-soft-fg hover:underline">
              {s.title}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** SRS-COL-030/040–042: proposal form plus shared-member intro requests. */
export function ProposalDialog({
  open,
  onClose,
  toClub,
  fromClubs,
  defaultTags = [],
  defaultWhat = '',
  refTarget,
  onSent,
}: {
  open: boolean;
  onClose: () => void;
  toClub: { id: string; name: string };
  fromClubs: ProposerClub[];
  defaultTags?: string[];
  defaultWhat?: string;
  refTarget?: { type: 'event' | 'together_jam'; id: string; title: string } | null;
  onSent?: (proposalId?: string) => void;
}) {
  const [fromClubId, setFromClubId] = useState(fromClubs[0]?.id ?? '');
  const [what, setWhat] = useState(defaultWhat);
  const [tags, setTags] = useState<string[]>(defaultTags.slice(0, COLLAB_LIMITS.proposalTags));
  const [period, setPeriod] = useState('');
  const [attachRef, setAttachRef] = useState(Boolean(refTarget));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [shared, setShared] = useState<{ count: number; named: { user_id: string; display_name: string }[] } | null>(null);
  const [introFor, setIntroFor] = useState<string | null>(null);
  const [introNote, setIntroNote] = useState('');
  const [introMsg, setIntroMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDone(false);
    setErr(null);
    setWhat(defaultWhat);
    setTags(defaultTags.slice(0, COLLAB_LIMITS.proposalTags));
    if (fromClubs[0]?.id) setFromClubId(fromClubs[0].id);
  }, [open, toClub.id, defaultWhat, defaultTags, fromClubs]);

  useEffect(() => {
    if (!open || !fromClubId) return;
    setShared(null);
    apiJson<{ count: number; named: { user_id: string; display_name: string }[] }>(
      `/api/collab/shared-members?from_club_id=${fromClubId}&to_club_id=${toClub.id}`
    )
      .then(setShared)
      .catch(() => setShared(null));
  }, [open, fromClubId, toClub.id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await apiJson<{ proposal?: { id: string } }>('/api/collab/proposals', {
        method: 'POST',
        body: JSON.stringify({
          from_club_id: fromClubId,
          to_club_id: toClub.id,
          what: what.trim(),
          need_tag_ids: tags,
          planned_period: period.trim() || null,
          ref_type: attachRef && refTarget ? refTarget.type : null,
          ref_id: attachRef && refTarget ? refTarget.id : null,
        }),
      });
      setDone(true);
      onSent?.(res.proposal?.id);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : '送出失敗');
    } finally {
      setBusy(false);
    }
  }

  async function sendIntro(memberId: string) {
    setIntroMsg(null);
    try {
      await apiJson('/api/collab/intro-requests', {
        method: 'POST',
        body: JSON.stringify({
          from_club_id: fromClubId,
          to_club_id: toClub.id,
          member_user_id: memberId,
          note: introNote.trim(),
        }),
      });
      setIntroFor(null);
      setIntroNote('');
      setIntroMsg('已經請對方幫忙引介。');
    } catch (e2) {
      setIntroMsg(e2 instanceof Error ? e2.message : '送出失敗');
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`向 ${toClub.name} 提出合作`}
      description="對方 14 天內可以回覆。有興趣的話，雙方會看到彼此社團的對外聯絡方式。"
      className="max-w-xl"
    >
      {done ? (
        <div className="space-y-4">
          <Notice tone="success">提案已送出。對方回覆時會通知你。</Notice>
          <Button variant="secondary" onClick={onClose}>
            關閉
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {fromClubs.length > 1 && (
            <Field label="用哪個社團提出">
              {(p) => (
                <Select {...p} value={fromClubId} onChange={(e) => setFromClubId(e.target.value)}>
                  {fromClubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}

          {shared && shared.count > 0 && (
            <div className="space-y-2 rounded-xl bg-surface-subtle p-3 text-sm text-fg-secondary">
              <p className="flex items-center gap-1.5 font-bold text-fg">
                <Users className="h-4 w-4" aria-hidden="true" />
                你們有 {shared.count} 位共同社員
              </p>
              {shared.named.length > 0 ? (
                <ul className="space-y-2">
                  {shared.named.map((m) => (
                    <li key={m.user_id} className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{m.display_name}</span>
                        <Button size="sm" variant="ghost" onClick={() => setIntroFor(m.user_id)}>
                          請他引介
                        </Button>
                      </div>
                      {introFor === m.user_id && (
                        <div className="space-y-2">
                          <Field label="一句話來意（最多 100 字）">
                            {(p) => (
                              <Input
                                {...p}
                                value={introNote}
                                maxLength={COLLAB_LIMITS.introNote}
                                onChange={(e) => setIntroNote(e.target.value)}
                              />
                            )}
                          </Field>
                          <Button size="sm" variant="secondary" onClick={() => sendIntro(m.user_id)}>
                            送出引介請求
                          </Button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>他們還沒開放被請求引介，可以先直接提案。</p>
              )}
              {introMsg && <p className="font-medium text-fg">{introMsg}</p>}
            </div>
          )}

          <Field label="想做什麼" hint="最多 200 字。例：12 月想一起辦一場配樂＋動畫的放映會。" required>
            {(p) => (
              <Textarea
                {...p}
                value={what}
                maxLength={COLLAB_LIMITS.proposalWhat}
                onChange={(e) => setWhat(e.target.value)}
              />
            )}
          </Field>
          <TagPicker label="需要你們什麼" value={tags} onChange={setTags} max={COLLAB_LIMITS.proposalTags} />
          <Field label="預計時間（選填）" hint="例：12 月中、下學期期初">
            {(p) => <Input {...p} value={period} maxLength={40} onChange={(e) => setPeriod(e.target.value)} />}
          </Field>
          {refTarget && (
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-fg-secondary">
              <input
                type="checkbox"
                checked={attachRef}
                onChange={(e) => setAttachRef(e.target.checked)}
                className="h-4 w-4 rounded accent-brand"
              />
              附上「{refTarget.title}」
            </label>
          )}
          {err && <Notice tone="danger">{err}</Notice>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" loading={busy} disabled={tags.length === 0 || what.trim().length < 5}>
              送出合作提案
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

/** SRS-COL-UI-03: name, school, matched tags, reasons, shared members, one action. */
export function CandidateList({
  candidates,
  fromClub,
  needTags,
  refTarget,
  emptyText,
}: {
  candidates: CandidateDTO[];
  fromClub: ProposerClub;
  needTags: string[];
  refTarget?: { type: 'event' | 'together_jam'; id: string; title: string } | null;
  emptyText: string;
}) {
  const [target, setTarget] = useState<CandidateDTO | null>(null);
  const [sent, setSent] = useState<Set<string>>(new Set());
  if (candidates.length === 0) {
    return <p className="rounded-xl bg-surface-subtle p-4 text-sm text-fg-secondary">{emptyText}</p>;
  }
  return (
    <>
      <ul className="divide-y-2 divide-line rounded-xl border-2 border-line">
        {candidates.map((c) => (
          <li key={c.club.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <Link href={`/clubs/${c.club.slug}`} className="inline-flex min-h-11 items-center font-display font-bold text-fg hover:underline">
                {c.club.university_short_name} {c.club.name}
              </Link>
              <ul className="space-y-0.5 text-sm text-fg-secondary">
                {c.reasons.map((r) => (
                  <li key={r}>・{r}</li>
                ))}
              </ul>
            </div>
            {sent.has(c.club.id) ? (
              <Badge tone="success">已提出</Badge>
            ) : (
              <Button variant="secondary" icon={<Handshake className="h-4 w-4" aria-hidden="true" />} onClick={() => setTarget(c)}>
                提出合作
              </Button>
            )}
          </li>
        ))}
      </ul>
      {target && (
        <ProposalDialog
          open
          onClose={() => setTarget(null)}
          toClub={target.club}
          fromClubs={[fromClub]}
          defaultTags={target.matched_tags.length ? target.matched_tags : needTags}
          refTarget={refTarget}
          onSent={() => setSent((prev) => new Set(prev).add(target.club.id))}
        />
      )}
    </>
  );
}

interface OpenCallClub {
  club: CollabClubRef;
  already_invited: boolean;
}

/**
 * SRS-COL-010–015 + 020–022: set the gap of an event or jam, see matching clubs,
 * and invite every same-domain club from other schools.
 */
export function CollabNeedPanel({
  club,
  targetType,
  targetId,
  targetTitle,
  allowOpenCall,
}: {
  club: ProposerClub;
  targetType: 'event' | 'together_jam';
  targetId: string;
  targetTitle: string;
  allowOpenCall: boolean;
}) {
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [candidates, setCandidates] = useState<CandidateDTO[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [openCall, setOpenCall] = useState<OpenCallClub[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const refTarget = { type: targetType, id: targetId, title: targetTitle };

  useEffect(() => {
    apiJson<{ need: { tag_ids: string[]; note: string } | null; candidates: CandidateDTO[] }>(
      `/api/collab/needs?club_id=${club.id}&target_type=${targetType}&target_id=${targetId}`
    )
      .then((j) => {
        if (j.need) {
          setTags(j.need.tag_ids);
          setNote(j.need.note.startsWith('原本徵求：') ? '' : j.need.note);
          setCandidates(j.candidates);
        }
      })
      .catch(() => {});
  }, [club.id, targetType, targetId]);

  async function saveNeed() {
    setBusy('need');
    setErr(null);
    setMsg(null);
    try {
      const j = await apiJson<{ candidates: CandidateDTO[] }>('/api/collab/needs', {
        method: 'PUT',
        body: JSON.stringify({ club_id: club.id, target_type: targetType, target_id: targetId, tag_ids: tags, note: note.trim() }),
      });
      setCandidates(j.candidates);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : '儲存失敗');
    } finally {
      setBusy(null);
    }
  }

  async function loadOpenCall() {
    setBusy('targets');
    setErr(null);
    try {
      const j = await apiJson<{ clubs: OpenCallClub[] }>(
        `/api/collab/open-call-targets?club_id=${club.id}&target_type=${targetType}&target_id=${targetId}`
      );
      setOpenCall(j.clubs);
      setPicked(new Set());
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : '讀取失敗');
    } finally {
      setBusy(null);
    }
  }

  async function sendOpenCall(ids: string[]) {
    setBusy('send');
    setErr(null);
    setMsg(null);
    try {
      const j = await apiJson<{ sent: number }>('/api/collab/open-calls', {
        method: 'POST',
        body: JSON.stringify({ club_id: club.id, target_type: targetType, target_id: targetId, to_club_ids: ids }),
      });
      setMsg(`已邀請 ${j.sent} 個社團。對方按「我們想參加」後，雙方社團頁都會出現這場合作。`);
      await loadOpenCall();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : '送出失敗');
    } finally {
      setBusy(null);
    }
  }

  const invitable = (openCall ?? []).filter((c) => !c.already_invited);

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <TagPicker
          label="這次缺什麼（選填）"
          value={tags}
          onChange={setTags}
          max={COLLAB_LIMITS.needTags}
        />
        <Field label="列表沒有的，寫在這裡（選填）" hint="例：天文望遠鏡。也會拿來找社團。">
          {(p) => <Input {...p} value={note} maxLength={COLLAB_LIMITS.needNote} onChange={(e) => setNote(e.target.value)} />}
        </Field>
        <Button variant="secondary" loading={busy === 'need'} onClick={saveNeed}>
          {tags.length || note.trim() ? '找能提供的社團' : '儲存'}
        </Button>
      </div>

      {candidates && (tags.length > 0 || note.trim()) && (
        <div className="space-y-2">
          <h3 className="font-display text-base font-bold text-fg">能提供的社團</h3>
          <CandidateList
            candidates={candidates}
            fromClub={club}
            needTags={tags}
            refTarget={refTarget}
            emptyText="目前還沒有社團能提供這項。之後 30 天內有相符的社團開放合作名片，會通知你一次。"
          />
        </div>
      )}

      {allowOpenCall && (
        <div className="space-y-3 border-t-2 border-line pt-4">
          <div>
            <h3 className="font-display text-base font-bold text-fg">邀請同領域的他校社團</h3>
            <p className="text-sm text-fg-muted">只列出已開放合作名片的社團。每週最多 3 批、每批最多 40 個。</p>
          </div>
          {openCall === null ? (
            <Button variant="secondary" loading={busy === 'targets'} onClick={loadOpenCall}>
              看看可以邀請誰
            </Button>
          ) : openCall.length === 0 ? (
            <p className="rounded-xl bg-surface-subtle p-4 text-sm text-fg-secondary">
              目前沒有同領域、已開放合作名片的他校社團。
            </p>
          ) : (
            <div className="space-y-3">
              <ul className="max-h-72 space-y-1 overflow-y-auto rounded-xl border-2 border-line p-2">
                {openCall.map((c) => (
                  <li key={c.club.id}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-sm text-fg-secondary hover:bg-surface-subtle">
                      <input
                        type="checkbox"
                        disabled={c.already_invited}
                        checked={c.already_invited || picked.has(c.club.id)}
                        onChange={(e) =>
                          setPicked((prev) => {
                            const next = new Set(prev);
                            if (e.target.checked) next.add(c.club.id);
                            else next.delete(c.club.id);
                            return next;
                          })
                        }
                        className="h-4 w-4 rounded accent-brand"
                      />
                      <span className="text-fg">
                        {c.club.university_short_name} {c.club.name}
                      </span>
                      {c.already_invited && <Badge>已邀請</Badge>}
                    </label>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button
                  loading={busy === 'send'}
                  disabled={invitable.length === 0}
                  onClick={() => sendOpenCall(invitable.slice(0, COLLAB_LIMITS.openCallBatchSize).map((c) => c.club.id))}
                >
                  全部邀請
                </Button>
                <Button
                  variant="secondary"
                  disabled={picked.size === 0 || busy === 'send'}
                  onClick={() => sendOpenCall(Array.from(picked))}
                >
                  只邀請勾選的社團
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {msg && <Notice tone="success">{msg}</Notice>}
      {err && <Notice tone="danger">{err}</Notice>}
    </div>
  );
}
