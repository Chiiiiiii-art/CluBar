'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCw, Sparkles } from 'lucide-react';
import {
  RADAR_MODE_LABELS,
  buildProposalDraftFromRadar,
  type RadarMatchDTO,
} from '@/lib/collab-radar';
import { Badge, Button, Card, EmptyState, Notice, Select } from '@/components/ui';
import { ProposalDialog, apiJson, type ProposerClub } from './CollabShared';

/**
 * 一起聚「跨校合辦雷達」卡片區塊：
 * 由 AI 從各社團公開貼文與活動抽取「主題 × 技能」，推薦跨校技能互補或主題重疊的合辦點子。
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

  if (viewerClubs.length === 0) return null;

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
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-fg">
          <Sparkles className="h-5 w-5 text-brand" aria-hidden="true" />
          跨校合辦雷達
        </h2>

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
            <span>已先跳過「{dismissedUndo.match.target_club.university_short_name} {dismissedUndo.match.target_club.name}」。</span>
            <Button variant="secondary" onClick={() => void handleUndoDismiss()}>
              復原
            </Button>
          </div>
        </Notice>
      )}

      {loading && matches === null ? (
        <p className="text-sm text-fg-muted">正在掃描跨校社團近期動態…</p>
      ) : !matches || matches.length === 0 ? (
        <EmptyState
          title="這批雷達點子都看完了"
          description="社團持續發布日常貼文或活動後，再點一次「換一批」就會重新媒合新組合。"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {matches.map((m) => {
            const roleLines = m.idea_pitch.split('\n').filter(Boolean);
            return (
              <Card key={m.id} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={`/clubs/${m.target_club.slug}`}
                    className="inline-flex min-h-11 items-center font-display text-base font-bold text-fg hover:underline"
                  >
                    {m.target_club.university_short_name} {m.target_club.name}
                  </Link>
                  <Badge tone={m.match_mode === 'skill_complement' ? 'accent' : 'neutral'}>
                    {RADAR_MODE_LABELS[m.match_mode]}
                  </Badge>
                </div>

                <p className="font-display text-base font-bold text-fg">{m.idea_title}</p>

                <div className="space-y-1 text-sm text-fg-secondary">
                  {roleLines.map((line, idx) => {
                    const sep = line.indexOf('：');
                    if (sep > 0) {
                      return (
                        <p key={idx}>
                          <span className="font-bold text-fg">{line.slice(0, sep + 1)}</span>
                          {line.slice(sep + 1)}
                        </p>
                      );
                    }
                    return <p key={idx}>{line}</p>;
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-x-2 text-xs text-fg-muted">
                  <span>參考：</span>
                  <Link
                    href={m.evidence_self.url}
                    className="inline-flex min-h-11 max-w-[14rem] items-center font-semibold text-brand-soft-fg hover:underline"
                    title={m.evidence_self.title}
                  >
                    <span className="truncate">你們《{m.evidence_self.title}》</span>
                  </Link>
                  <span aria-hidden="true">×</span>
                  <Link
                    href={m.evidence_target.url}
                    className="inline-flex min-h-11 max-w-[14rem] items-center font-semibold text-brand-soft-fg hover:underline"
                    title={m.evidence_target.title}
                  >
                    <span className="truncate">對方《{m.evidence_target.title}》</span>
                  </Link>
                </div>

                <div className="mt-auto flex flex-wrap items-center gap-2 border-t-2 border-line pt-3">
                  <Button
                    variant="primary"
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
          defaultWhat={buildProposalDraftFromRadar(proposeMatch.idea_title, proposeMatch.idea_pitch)}
          onSent={(proposalId) => void handleProposalSent(proposeMatch, proposalId)}
        />
      )}
    </section>
  );
}
