'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Handshake, RefreshCw, Sparkles } from 'lucide-react';
import {
  RADAR_MODE_LABELS,
  buildProposalDraftFromRadar,
  type RadarMatchDTO,
} from '@/lib/collab-radar';
import { Badge, Button, Card, ClubMark, EmptyState, Notice, Select, buttonClasses } from '@/components/ui';
import { ProposalDialog, apiJson, type ProposerClub } from './CollabShared';

function parseRoles(ideaPitch: string): { selfRole: string; targetRole: string } {
  const lines = ideaPitch
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const stripPrefix = (s: string) => s.replace(/^(你們出|對方出)[：:]\s*/, '').trim();
  return {
    selfRole: lines[0] ? stripPrefix(lines[0]) : ideaPitch.trim(),
    targetRole: lines[1] ? stripPrefix(lines[1]) : '',
  };
}

/**
 * 一起聚「跨校合辦雷達」卡片區塊：
 * 以 CluBar 貼紙通行證語彙呈現跨校交集切入點、雙邊專長分工與真實作品出處。
 */
export function CollabRadarSection({ viewerClubs }: { viewerClubs: ProposerClub[] }) {
  const [selectedClubId, setSelectedClubId] = useState(viewerClubs[0]?.id ?? '');
  const [matches, setMatches] = useState<RadarMatchDTO[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [dismissedUndo, setDismissedUndo] = useState<{
    match: RadarMatchDTO;
    clubId: string;
  } | null>(null);
  const [proposeMatch, setProposeMatch] = useState<RadarMatchDTO | null>(null);

  useEffect(() => {
    if (viewerClubs.length > 0 && !viewerClubs.some((c) => c.id === selectedClubId)) {
      setSelectedClubId(viewerClubs[0].id);
    }
  }, [viewerClubs, selectedClubId]);

  const loadRadar = useCallback(async (clubId: string, refresh = false) => {
    if (!clubId) return;
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setErr(null);

    try {
      const q = new URLSearchParams({ club_id: clubId });
      if (refresh) q.set('refresh', '1');
      const res = await apiJson<{ matches: RadarMatchDTO[] }>(
        `/api/collab/radar?${q.toString()}`
      );
      setMatches(res.matches);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '雷達讀取失敗，請稍後再試。');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (selectedClubId) {
      void loadRadar(selectedClubId, false);
    }
  }, [selectedClubId, loadRadar]);

  if (viewerClubs.length === 0) {
    return (
      <Card>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-border-ink bg-spark text-spark-fg tactile-shadow-sm">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-lg font-black tracking-tight text-fg">跨校合辦雷達</h2>
        </div>
        <p className="mt-2 text-base text-fg-muted">
          AI 從各社團公開的作品和活動，找出主題相近、專長互補的外校社團，附上雙方作品出處。社團幹部登入後才看得到。
        </p>
        <Link
          href="/login?callbackUrl=%2Ftogether"
          className={`${buttonClasses({ variant: 'secondary' })} mt-3`}
        >
          用示範帳號看雷達
        </Link>
      </Card>
    );
  }

  const activeClub = viewerClubs.find((c) => c.id === selectedClubId) ?? viewerClubs[0];

  async function handleDismiss(match: RadarMatchDTO) {
    setErr(null);
    setMatches((prev) => (prev ? prev.filter((m) => m.id !== match.id) : prev));
    try {
      await apiJson(`/api/collab/radar/${match.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ club_id: selectedClubId, action: 'dismiss' }),
      });
      setDismissedUndo({ match, clubId: selectedClubId });
    } catch (e) {
      setErr(e instanceof Error ? e.message : '無法更新狀態');
      void loadRadar(selectedClubId, false);
    }
  }

  async function handleUndoDismiss() {
    if (!dismissedUndo) return;
    const { match, clubId } = dismissedUndo;
    setDismissedUndo(null);
    try {
      await apiJson(`/api/collab/radar/${match.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ club_id: clubId, action: 'undo_dismiss' }),
      });
      if (clubId === selectedClubId) {
        setMatches((prev) => (prev ? [match, ...prev] : [match]));
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : '復原失敗');
    }
  }

  async function handleProposalSent(match: RadarMatchDTO, proposalId?: string) {
    setMatches((prev) => (prev ? prev.filter((m) => m.id !== match.id) : prev));
    try {
      await apiJson(`/api/collab/radar/${match.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          club_id: selectedClubId,
          action: 'mark_interested',
          proposal_id: proposalId,
        }),
      });
    } catch {
      // Non-fatal: proposal was already sent.
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-border-ink bg-spark text-spark-fg tactile-shadow-sm">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-lg font-black tracking-tight text-fg">
            跨校合辦雷達
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewerClubs.length > 1 && (
            <Select
              aria-label="選擇查看雷達的社團"
              value={selectedClubId}
              onChange={(e) => setSelectedClubId(e.target.value)}
              className="w-auto"
            >
              {viewerClubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
          <Button
            variant="secondary"
            loading={refreshing}
            icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            onClick={() => void loadRadar(selectedClubId, true)}
          >
            換一批
          </Button>
        </div>
      </div>

      {err && <Notice tone="danger">{err}</Notice>}

      {dismissedUndo && (
        <Notice tone="info">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              已先跳過「{dismissedUndo.match.target_club.university_short_name}{' '}
              {dismissedUndo.match.target_club.name}」。
            </span>
            <Button variant="secondary" onClick={() => void handleUndoDismiss()}>
              復原
            </Button>
          </div>
        </Notice>
      )}

      {loading && matches === null ? (
        <div className="grid gap-4 sm:grid-cols-2" aria-busy="true" aria-label="載入跨校合辦雷達">
          {[0, 1].map((i) => (
            <Card key={i} className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-surface-subtle" />
                <div className="h-5 w-40 rounded-md bg-surface-subtle" />
              </div>
              <div className="h-6 w-3/4 rounded-md bg-surface-subtle" />
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="h-20 rounded-xl bg-surface-subtle" />
                <div className="h-20 rounded-xl bg-surface-subtle" />
              </div>
            </Card>
          ))}
        </div>
      ) : !matches || matches.length === 0 ? (
        <EmptyState
          title="這批雷達點子都看完了"
          description="社團持續發布日常貼文或活動後，再點一次「換一批」就會重新媒合新組合。"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {matches.map((m) => {
            const { selfRole, targetRole } = parseRoles(m.idea_pitch);
            return (
              <Card
                key={m.id}
                interactive
                padded={false}
                className="flex flex-col overflow-hidden"
              >
                <div className="flex flex-1 flex-col gap-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/clubs/${m.target_club.slug}`}
                      className="group flex min-h-11 min-w-0 items-center gap-3"
                    >
                      <ClubMark
                        name={m.target_club.name}
                        seed={m.target_club.slug}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-fg-muted">
                          {m.target_club.university_short_name}
                        </p>
                        <p className="truncate font-display text-base font-bold text-fg group-hover:underline">
                          {m.target_club.name}
                        </p>
                      </div>
                    </Link>
                    <Badge
                      tone={m.match_mode === 'skill_complement' ? 'accent' : 'neutral'}
                      className="shrink-0"
                    >
                      {RADAR_MODE_LABELS[m.match_mode]}
                    </Badge>
                  </div>

                  <h3 className="font-display text-xl font-black leading-snug tracking-tight text-fg">
                    {m.idea_title}
                  </h3>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="flex flex-col justify-between gap-2 rounded-xl bg-surface-subtle p-3">
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-fg-muted">你們出</p>
                        <p className="text-sm font-medium leading-snug text-fg">
                          {selfRole}
                        </p>
                      </div>
                      <Link
                        href={m.evidence_self.url}
                        title={m.evidence_self.title}
                        className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-brand-soft-fg hover:underline"
                      >
                        <span className="truncate">{m.evidence_self.title}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>

                    <div className="flex flex-col justify-between gap-2 rounded-xl bg-surface-subtle p-3">
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-fg-muted">對方出</p>
                        <p className="text-sm font-medium leading-snug text-fg">
                          {targetRole || m.target_club.name}
                        </p>
                      </div>
                      <Link
                        href={m.evidence_target.url}
                        title={m.evidence_target.title}
                        className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-brand-soft-fg hover:underline"
                      >
                        <span className="truncate">{m.evidence_target.title}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-line bg-surface-subtle px-5 py-3">
                  <Button
                    variant="secondary"
                    icon={<Handshake className="h-4 w-4" aria-hidden="true" />}
                    onClick={() => setProposeMatch(m)}
                  >
                    有興趣聊聊
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => void handleDismiss(m)}
                  >
                    先跳過
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {proposeMatch && activeClub && (
        <ProposalDialog
          open
          onClose={() => setProposeMatch(null)}
          toClub={proposeMatch.target_club}
          fromClubs={[activeClub, ...viewerClubs.filter((c) => c.id !== activeClub.id)]}
          defaultTags={proposeMatch.suggested_need_tags}
          defaultWhat={buildProposalDraftFromRadar(proposeMatch.idea_title)}
          onSent={(proposalId) => void handleProposalSent(proposeMatch, proposalId)}
        />
      )}
    </section>
  );
}
