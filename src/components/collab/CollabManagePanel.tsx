'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Handshake } from 'lucide-react';
import {
  COLLAB_LIMITS,
  PROPOSAL_STATUS_LABELS,
  VISIBILITY_LABELS,
  collabTagLabels,
} from '@/lib/collab';
import {
  Badge,
  Button,
  Card,
  Field,
  FilterChip,
  Input,
  Notice,
  Select,
  useConfirm,
} from '@/components/ui';
import { ReportModal } from '@/components/ReportModal';
import {
  ProposalDialog,
  TagPicker,
  apiJson,
  type CollabProfileDTO,
} from './CollabShared';

interface ProposalDTO {
  id: string;
  direction: 'incoming' | 'outgoing';
  kind: 'proposal' | 'open_call';
  status: string;
  what: string;
  need_tags: string[];
  planned_period: string | null;
  ref: { type: string; title: string; url: string } | null;
  other_club: { id: string; slug: string; name: string; university_short_name: string };
  other_contacts: { type?: string; label: string; url: string }[] | null;
  shared_member_count: number;
  created_at: string;
  expires_at: string;
}

interface CaseDTO {
  id: string;
  host: { id: string; name: string };
  partner: { id: string; name: string };
  title: string;
  url: string;
  ended_at: string;
  can_hide_until: string;
  reviews: { club_id: string; body: string }[] | null;
  review_pending_for: string[];
  hidden: boolean;
}

interface SeekingDTO {
  need_id: string;
  club: { id: string; slug: string; name: string };
  target: { title: string; url: string };
  matched: string[];
}

interface RelationDTO {
  other_club: { id: string; slug: string; name: string; university_short_name: string };
  collab_count: number;
  last_collab_at: string | null;
  last_target: { title: string; url: string | null } | null;
  my_contact_role: string | null;
  their_contact_role: string | null;
}

type ProfileForm = Omit<CollabProfileDTO, 'club' | 'showcase' | 'updated_at'> & {
  showcase: { type: 'post' | 'event' | 'together_item'; id: string }[];
};

function toForm(p: CollabProfileDTO): ProfileForm {
  return {
    is_open: p.is_open,
    visibility: p.visibility,
    offer_tags: p.offer_tags,
    offer_custom: p.offer_custom ?? [],
    seek_tags: p.seek_tags,
    formats: p.formats,
    available_from: p.available_from,
    available_until: p.available_until,
    pitch: p.pitch,
    showcase: p.showcase.map((s) => ({ type: s.type as 'post' | 'event' | 'together_item', id: s.id })),
    push_enabled: p.push_enabled,
    radar_opt_out: p.radar_opt_out ?? false,
  };
}

function day(iso: string | null) {
  return iso ? iso.slice(0, 10) : '';
}

export function CollabManagePanel({
  club,
  isOwner,
  posts,
  events,
}: {
  club: { id: string; slug: string; name: string };
  isOwner: boolean;
  posts: { id: string; headline: string; status: string }[];
  events: { id: string; title: string }[];
}) {
  const confirm = useConfirm();
  const [form, setForm] = useState<ProfileForm | null>(null);
  const [handoverReview, setHandoverReview] = useState(false);
  const [tagOrder, setTagOrder] = useState<string[] | null>(null);
  const [proposals, setProposals] = useState<ProposalDTO[]>([]);
  const [cases, setCases] = useState<CaseDTO[]>([]);
  const [pushes, setPushes] = useState<{ id: string; reason: string; link_url: string; expires_at: string }[]>([]);
  const [relations, setRelations] = useState<RelationDTO[]>([]);
  const [seeking, setSeeking] = useState<SeekingDTO[]>([]);
  const [roleDrafts, setRoleDrafts] = useState<Record<string, string>>({});
  const [proposeTo, setProposeTo] = useState<{ id: string; name: string } | null>(null);
  const [reviewDrafts, setReviewDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ label: string; run: () => Promise<void> } | null>(null);

  const load = useCallback(async () => {
    const [p, inbox, rel] = await Promise.all([
      apiJson<{ profile: CollabProfileDTO; needs_handover_review: boolean; tag_order: string[] | null }>(`/api/clubs/${club.slug}/collab-profile`),
      apiJson<{ proposals: ProposalDTO[]; cases: CaseDTO[]; pushes: typeof pushes; seeking: SeekingDTO[] }>(`/api/clubs/${club.slug}/collab/inbox`),
      apiJson<{ relations: RelationDTO[] }>(`/api/clubs/${club.slug}/relations`),
    ]);
    setForm(toForm(p.profile));
    setHandoverReview(p.needs_handover_review);
    setTagOrder(p.tag_order);
    setProposals(inbox.proposals);
    setCases(inbox.cases);
    setPushes(inbox.pushes);
    setSeeking(inbox.seeking ?? []);
    setRelations(rel.relations);
  }, [club.slug]);

  useEffect(() => {
    load().catch((e) => setErr(e instanceof Error ? e.message : '讀取失敗'));
  }, [load]);

  async function saveProfile(next: ProfileForm, quiet = false) {
    setBusy('profile');
    setErr(null);
    if (!quiet) setMsg(null);
    try {
      await apiJson(`/api/clubs/${club.slug}/collab-profile`, {
        method: 'PUT',
        body: JSON.stringify(next),
      });
      setForm(next);
      setHandoverReview(false);
      return true;
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : '儲存失敗');
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function onSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const wasOpen = form.is_open;
    const ok = await saveProfile({ ...form, is_open: true });
    if (ok) {
      setUndo(null);
      setMsg(wasOpen ? '已儲存。' : '合作名片已開啟。');
      void load();
    }
  }

  async function closeProfile() {
    if (!form) return;
    const ok = await saveProfile({ ...form, is_open: false });
    if (!ok) return;
    // SRS-COL-UI-06: closing the card is reversible, so offer 復原 instead of a confirm.
    setMsg(null);
    setUndo({
      label: '合作名片已暫停。',
      run: async () => {
        if (await saveProfile({ ...form, is_open: true }, true)) setMsg('合作名片已開啟。');
      },
    });
  }

  async function respond(p: ProposalDTO, action: 'interested' | 'declined' | 'withdraw' | 'restore') {
    setBusy(p.id);
    setErr(null);
    setMsg(null);
    try {
      await apiJson(`/api/collab/proposals/${p.id}/respond`, { method: 'POST', body: JSON.stringify({ action }) });
      if (action === 'withdraw') {
        setUndo({
          label: `已撤回給 ${p.other_club.name} 的提案。`,
          run: async () => {
            await apiJson(`/api/collab/proposals/${p.id}/respond`, { method: 'POST', body: JSON.stringify({ action: 'restore' }) });
            await load();
          },
        });
      }
      await load();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : '操作失敗');
    } finally {
      setBusy(null);
    }
  }

  async function hideCase(c: CaseDTO) {
    const ok = await confirm({
      title: '這個合作案例不公開？',
      description: '「一起聚」與社團頁都不會再出現這張合作案例卡，之後無法改回公開。',
      confirmLabel: '不公開',
    });
    if (!ok) return;
    try {
      await apiJson(`/api/collab/cases/${c.id}/hide`, { method: 'POST' });
      await load();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : '操作失敗');
    }
  }

  async function saveReview(c: CaseDTO) {
    try {
      await apiJson('/api/collab/reviews', {
        method: 'POST',
        body: JSON.stringify({ link_id: c.id, club_id: club.id, body: (reviewDrafts[c.id] ?? '').trim() }),
      });
      setMsg('回顧已送出。對方也寫完、或 14 天後會一起公開。');
      await load();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : '送出失敗');
    }
  }

  async function saveRole(r: RelationDTO) {
    try {
      await apiJson(`/api/clubs/${club.slug}/relations`, {
        method: 'PATCH',
        body: JSON.stringify({ other_club_id: r.other_club.id, contact_role: (roleDrafts[r.other_club.id] ?? '').trim() }),
      });
      setMsg('窗口職位已更新。');
      await load();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : '儲存失敗');
    }
  }

  if (!form) {
    return err ? <Notice tone="danger">{err}</Notice> : <p className="text-sm text-fg-muted">讀取中…</p>;
  }

  const incoming = proposals.filter((p) => p.direction === 'incoming');
  const outgoing = proposals.filter((p) => p.direction === 'outgoing');
  const showcaseOptions = [
    ...posts.filter((p) => p.status === 'published').map((p) => ({ type: 'post' as const, id: p.id, title: p.headline })),
    ...events.map((e) => ({ type: 'event' as const, id: e.id, title: e.title })),
  ];

  return (
    <div className="space-y-6">
      {handoverReview && (
        <Notice tone="warning" title="換屆了，確認一下合作名片">
          這張名片是上一屆填的。看一下要沿用、修改，還是先關閉，按「儲存合作名片」就算確認。
        </Notice>
      )}
      {msg && <Notice tone="success">{msg}</Notice>}
      {err && <Notice tone="danger">{err}</Notice>}
      {undo && (
        <Notice
          tone="info"
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                const u = undo;
                setUndo(null);
                await u.run();
              }}
            >
              復原
            </Button>
          }
        >
          {undo.label}
        </Notice>
      )}

      <Card>
        <form onSubmit={onSaveProfile} className="space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-fg">合作名片</h2>
            {form.is_open && <p className="text-sm text-fg-muted">已開啟，其他社團的幹部看得到。</p>}
          </div>

          <TagPicker
            label="你們能提供什麼？"
            value={form.offer_tags}
            onChange={(v) => setForm({ ...form, offer_tags: v })}
            max={COLLAB_LIMITS.profileTags}
            order={tagOrder}
            custom={{ value: form.offer_custom, onChange: (v) => setForm({ ...form, offer_custom: v }) }}
          />

          <details className="group rounded-xl border-2 border-border-strong">
            <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-bold text-fg-secondary">
              更多設定（選填）
            </summary>
            <div className="space-y-4 px-4 pb-4">
              <Field label="一句話介紹">
                {(p) => (
                  <Input
                    {...p}
                    value={form.pitch}
                    maxLength={COLLAB_LIMITS.pitch}
                    placeholder="例：有錄音室，想和動畫社一起做 MV"
                    onChange={(e) => setForm({ ...form, pitch: e.target.value })}
                  />
                )}
              </Field>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="開放合作：從">
                  {(p) => (
                    <Input {...p} type="date" value={day(form.available_from)} onChange={(e) => setForm({ ...form, available_from: e.target.value || null })} />
                  )}
                </Field>
                <Field label="到" hint="過了這天自動暫停。">
                  {(p) => (
                    <Input {...p} type="date" value={day(form.available_until)} onChange={(e) => setForm({ ...form, available_until: e.target.value || null })} />
                  )}
                </Field>
              </div>

              <Field label="誰看得到">
                {(p) => (
                  <Select
                    {...p}
                    value={form.visibility}
                    onChange={(e) => setForm({ ...form, visibility: e.target.value as ProfileForm['visibility'] })}
                  >
                    {(Object.keys(VISIBILITY_LABELS) as ProfileForm['visibility'][]).map((v) => (
                      <option key={v} value={v}>
                        {VISIBILITY_LABELS[v]}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>

              {showcaseOptions.length > 0 && (
                <fieldset className="space-y-2">
                  <legend className="text-sm font-bold text-fg-body">代表作品（最多 {COLLAB_LIMITS.showcase} 件）</legend>
                  <div className="flex flex-wrap gap-2">
                    {showcaseOptions.slice(0, 20).map((o) => {
                      const selected = form.showcase.some((s) => s.id === o.id);
                      return (
                        <FilterChip
                          key={o.id}
                          selected={selected}
                          disabled={!selected && form.showcase.length >= COLLAB_LIMITS.showcase}
                          onClick={() =>
                            setForm({
                              ...form,
                              showcase: selected
                                ? form.showcase.filter((s) => s.id !== o.id)
                                : [...form.showcase, { type: o.type, id: o.id }],
                            })
                          }
                        >
                          {o.title}
                        </FilterChip>
                      );
                    })}
                  </div>
                </fieldset>
              )}

              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-fg-secondary">
                <input
                  type="checkbox"
                  checked={form.push_enabled}
                  disabled={!isOwner}
                  onChange={(e) => setForm({ ...form, push_enabled: e.target.checked })}
                />
                有社團需要時通知我們（只有社長能改）
              </label>

              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-fg-secondary">
                <input
                  type="checkbox"
                  checked={Boolean(form.radar_opt_out)}
                  disabled={!isOwner}
                  onChange={(e) => setForm({ ...form, radar_opt_out: e.target.checked })}
                />
                暫停出現在其他社團的跨校合辦雷達（只有社長能改）
              </label>

              {form.is_open && (
                <Button type="button" variant="secondary" onClick={() => void closeProfile()}>
                  暫停合作名片
                </Button>
              )}
            </div>
          </details>

          <Button
            type="submit"
            loading={busy === 'profile'}
            disabled={form.offer_tags.length + form.offer_custom.length === 0}
          >
            {form.is_open ? '儲存' : '開啟合作名片'}
          </Button>
        </form>
      </Card>

      {form.is_open && seeking.length > 0 && (
        <Card className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fg">這些社團在找你</h2>
          <ul className="space-y-2">
            {seeking.map((n) => (
              <li key={n.need_id}>
                <Link
                  href={n.target.url}
                  className="tactile-press flex min-h-11 items-center gap-3 rounded-xl border-2 border-border-ink bg-surface px-4 py-3"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-fg">{n.club.name}／{n.target.title}</span>
                    <span className="block text-sm text-fg-secondary">需要你們的{n.matched.join('、')}</span>
                  </span>
                  <span aria-hidden="true" className="text-fg">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="space-y-4">
        <h2 className="font-display text-lg font-bold text-fg">收到的邀請</h2>
        {pushes.length > 0 && (
          <ul className="space-y-2">
            {pushes.map((p) => (
              <li key={p.id} className="rounded-xl bg-surface-subtle p-3 text-sm text-fg-secondary">
                {p.reason}{' '}
                <Link href={p.link_url} className="inline-flex min-h-11 items-center font-semibold text-brand-soft-fg hover:underline">
                  去看看
                </Link>
              </li>
            ))}
          </ul>
        )}
        {incoming.length === 0 ? (
          <p className="text-sm text-fg-subtle">目前沒有收到合作提案或徵集邀請。</p>
        ) : (
          <ul className="space-y-3">
            {incoming.map((p) => (
              <ProposalRow key={p.id} p={p}>
                {p.status === 'pending' && (
                  <div className="flex flex-wrap gap-2">
                    <Button size="md" variant="secondary" loading={busy === p.id} onClick={() => respond(p, 'interested')}>
                      {p.kind === 'open_call' ? '我們想參加' : '有興趣，交換聯絡方式'}
                    </Button>
                    <Button size="md" variant="ghost" disabled={busy === p.id} onClick={() => respond(p, 'declined')}>
                      現在不方便
                    </Button>
                    <ReportModal targetType="collab_proposal" targetId={p.id} isLoggedIn buttonLabel="檢舉" />
                  </div>
                )}
              </ProposalRow>
            ))}
          </ul>
        )}
      </Card>

      <Card className="space-y-4">
        <h2 className="font-display text-lg font-bold text-fg">送出的提案與徵集</h2>
        {outgoing.length === 0 ? (
          <p className="text-sm text-fg-subtle">還沒有送出過。可以到「一起聚 → 找合作」看看有哪些社團。</p>
        ) : (
          <ul className="space-y-3">
            {outgoing.map((p) => (
              <ProposalRow key={p.id} p={p}>
                {p.status === 'pending' && p.kind === 'proposal' && (
                  <Button size="md" variant="ghost" loading={busy === p.id} onClick={() => respond(p, 'withdraw')}>
                    撤回提案
                  </Button>
                )}
              </ProposalRow>
            ))}
          </ul>
        )}
      </Card>

      <Card className="space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-fg">合作過的社團</h2>
          <p className="text-sm text-fg-muted">這份清單跟著社團走，換屆後新幹部也看得到。只有本社幹部看得到合作次數。</p>
        </div>
        {relations.length === 0 ? (
          <p className="text-sm text-fg-subtle">還沒有合作紀錄。對方同意共同署名或接受徵集後，會自動記在這裡。</p>
        ) : (
          <ul className="divide-y-2 divide-line">
            {relations.map((r) => (
              <li key={r.other_club.id} className="space-y-2 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/clubs/${r.other_club.slug}`} className="inline-flex min-h-11 items-center font-display font-bold text-fg hover:underline">
                    {r.other_club.university_short_name} {r.other_club.name}
                  </Link>
                  <Button
                    variant="secondary"
                    icon={<Handshake className="h-4 w-4" aria-hidden="true" />}
                    onClick={() => setProposeTo({ id: r.other_club.id, name: r.other_club.name })}
                  >
                    再提一次合作
                  </Button>
                </div>
                <p className="text-sm text-fg-secondary">
                  合作 {r.collab_count} 次
                  {r.last_collab_at && `・最近 ${r.last_collab_at.slice(0, 10)}`}
                  {r.last_target && (
                    <>
                      ・
                      {r.last_target.url ? (
                        <Link href={r.last_target.url} className="font-semibold text-brand-soft-fg hover:underline">
                          {r.last_target.title}
                        </Link>
                      ) : (
                        r.last_target.title
                      )}
                    </>
                  )}
                  {r.their_contact_role && `・對方窗口：${r.their_contact_role}`}
                </p>
                <div className="flex flex-wrap items-end gap-2">
                  <Field label="我們的窗口職位" className="min-w-0 flex-1">
                    {(p) => (
                      <Input
                        {...p}
                        maxLength={20}
                        placeholder="例：美宣、公關長"
                        value={roleDrafts[r.other_club.id] ?? r.my_contact_role ?? ''}
                        onChange={(e) => setRoleDrafts({ ...roleDrafts, [r.other_club.id]: e.target.value })}
                      />
                    )}
                  </Field>
                  <Button variant="ghost" onClick={() => saveRole(r)}>
                    儲存職位
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {cases.length > 0 && (
        <Card className="space-y-4">
          <h2 className="font-display text-lg font-bold text-fg">合作案例</h2>
          <ul className="space-y-3">
            {cases.map((c) => {
              const other = c.host.id === club.id ? c.partner : c.host;
              const canHide = isOwner && !c.hidden && Date.now() < new Date(c.can_hide_until).getTime();
              const reviewOpen = c.reviews !== null && c.review_pending_for.includes(club.id);
              return (
                <li key={c.id} className="space-y-2 rounded-xl bg-surface-subtle p-4 text-sm text-fg-secondary">
                  <p>
                    和 {other.name}：
                    <Link href={c.url} className="font-semibold text-brand-soft-fg hover:underline">
                      {c.title}
                    </Link>
                    {c.hidden && <Badge className="ml-2">不公開</Badge>}
                  </p>
                  {canHide && (
                    <Button size="md" variant="ghost" onClick={() => hideCase(c)}>
                      不公開這個案例
                    </Button>
                  )}
                  {reviewOpen && (
                    <div className="space-y-2">
                      <Field label="寫一段合作回顧（最多 200 字，只放文字）">
                        {(p) => (
                          <Input
                            {...p}
                            maxLength={COLLAB_LIMITS.reviewBody}
                            value={reviewDrafts[c.id] ?? ''}
                            onChange={(e) => setReviewDrafts({ ...reviewDrafts, [c.id]: e.target.value })}
                          />
                        )}
                      </Field>
                      <Button size="md" variant="secondary" onClick={() => saveReview(c)}>
                        送出回顧
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {proposeTo && (
        <ProposalDialog
          open
          onClose={() => setProposeTo(null)}
          toClub={proposeTo}
          fromClubs={[club]}
          onSent={() => void load()}
        />
      )}
    </div>
  );
}

function ProposalRow({ p, children }: { p: ProposalDTO; children?: React.ReactNode }) {
  return (
    <li className="space-y-2 rounded-xl border-2 border-line p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/clubs/${p.other_club.slug}`} className="inline-flex min-h-11 items-center font-display font-bold text-fg hover:underline">
          {p.other_club.university_short_name} {p.other_club.name}
        </Link>
        <Badge tone={p.status === 'interested' || p.status === 'realized' ? 'success' : 'neutral'}>
          {PROPOSAL_STATUS_LABELS[p.status] ?? '處理中'}
        </Badge>
        {p.kind === 'open_call' && <Badge tone="accent">徵集邀請</Badge>}
      </div>
      <p className="text-sm text-fg">{p.what}</p>
      {p.need_tags.length > 0 && <p className="text-sm text-fg-secondary">需要：{collabTagLabels(p.need_tags)}</p>}
      {p.planned_period && <p className="text-sm text-fg-secondary">預計時間：{p.planned_period}</p>}
      {p.ref && (
        <p className="text-sm">
          <Link href={p.ref.url} className="font-semibold text-brand-soft-fg hover:underline">
            {p.ref.title}
          </Link>
        </p>
      )}
      {p.shared_member_count > 0 && (
        <p className="text-sm text-fg-secondary">你們有 {p.shared_member_count} 位共同社員</p>
      )}
      {p.other_contacts && (
        <div className="rounded-lg bg-surface-subtle p-3 text-sm">
          <p className="font-bold text-fg">{p.other_club.name} 的聯絡方式</p>
          {p.other_contacts.length === 0 ? (
            <p className="text-fg-secondary">對方社團頁還沒填聯絡方式，可以從社團頁的問答箱留言。</p>
          ) : (
            <ul className="flex flex-wrap gap-x-4">
              {p.other_contacts.map((l) => (
                <li key={l.url}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-brand-soft-fg hover:underline">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {p.status === 'pending' && (
        <p className="text-sm text-fg-subtle">{p.expires_at.slice(0, 10)} 前沒回覆會自動結束</p>
      )}
      {children}
    </li>
  );
}
