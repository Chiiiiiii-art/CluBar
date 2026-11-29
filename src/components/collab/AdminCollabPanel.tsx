'use client';

import { useEffect, useState } from 'react';
import { COLLAB_LIMITS } from '@/lib/collab';
import { Button, Card, Notice } from '@/components/ui';
import { apiJson } from './CollabShared';

interface Metrics {
  open_profiles: number;
  verified_clubs: number;
  open_ratio: number;
  schools_with_open_profiles: number;
  realized_per_100_clubs: number;
  collaborations_this_semester: number;
  first_time_ratio: number;
  cross_domain_ratio: number;
  proposal_reply_ratio: number;
  median_days_to_reply: number | null;
  avg_schools_per_jam: number | null;
  flags: { collab_push: boolean; collab_reviews: boolean };
  push_ready: boolean;
  reviews_threshold_met: boolean;
  custom_offers: { text: string; clubs: number }[];
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** §8 營運指標 and the P4/P5 switches. Admin-only; never shown on public pages (AGENTS.md rule 3). */
export function AdminCollabPanel() {
  const [m, setM] = useState<Metrics | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    apiJson<{ metrics: Metrics }>('/api/admin/collab')
      .then((j) => setM(j.metrics))
      .catch((e) => setErr(e instanceof Error ? e.message : '讀取失敗'));
  }, []);

  async function toggle(key: 'collab_push' | 'collab_reviews', enabled: boolean) {
    setBusy(key);
    setErr(null);
    try {
      const j = await apiJson<{ metrics: Metrics }>('/api/admin/collab', {
        method: 'PATCH',
        body: JSON.stringify({ key, enabled }),
      });
      setM(j.metrics);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '更新失敗');
    } finally {
      setBusy(null);
    }
  }

  if (!m) return err ? <Notice tone="danger">{err}</Notice> : <p className="text-sm text-fg-muted">讀取中…</p>;

  const rows: [string, string, string][] = [
    ['公開合作意向比例', `${pct(m.open_ratio)}（${m.open_profiles}／${m.verified_clubs} 社）`, '目標 ≥ 30%'],
    ['開放名片的學校數', `${m.schools_with_open_profiles} 校`, ''],
    ['每 100 社本學期促成的合作', m.realized_per_100_clubs.toFixed(1), '目標 ≥ 65'],
    ['本學期合作中第一次往來的比例', pct(m.first_time_ratio), '目標 ≥ 70%'],
    ['本學期合作中跨領域的比例', pct(m.cross_domain_ratio), '目標 ≥ 40%'],
    ['提案 14 天內回覆率', pct(m.proposal_reply_ratio), '目標 ≥ 60%'],
    ['送出到有興趣的天數中位數', m.median_days_to_reply === null ? '尚無資料' : `${m.median_days_to_reply.toFixed(1)} 天`, '目標 ≤ 7 天'],
    ['每場共作平均參與校數', m.avg_schools_per_jam === null ? '尚無資料' : m.avg_schools_per_jam.toFixed(1), '目標 ≥ 8'],
  ];

  return (
    <div className="space-y-6">
      {err && <Notice tone="danger">{err}</Notice>}
      <Card className="space-y-3">
        <h2 className="font-display text-lg font-bold text-fg">合作媒合營運指標（只在後台）</h2>
        <dl className="divide-y-2 divide-line">
          {rows.map(([k, v, goal]) => (
            <div key={k} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
              <dt className="text-fg-secondary">{k}</dt>
              <dd className="font-mono tabular-nums text-fg">
                {v} {goal && <span className="ml-2 font-sans text-fg-subtle">{goal}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-fg">主動推播</h2>
          <p className="text-sm text-fg-muted">
            開放名片的社團達 {COLLAB_LIMITS.pushMinOpenProfiles} 個、分布 {COLLAB_LIMITS.pushMinSchools} 校以上，而且這裡打開，才會主動通知。
            目前{m.push_ready ? '已在運作' : m.flags.collab_push ? '已打開，但還沒達到門檻' : '關閉'}。
          </p>
        </div>
        <Button
          variant="secondary"
          loading={busy === 'collab_push'}
          onClick={() => toggle('collab_push', !m.flags.collab_push)}
        >
          {m.flags.collab_push ? '關閉主動推播' : '打開主動推播'}
        </Button>
      </Card>

      <Card className="space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-fg">合作回顧</h2>
          <p className="text-sm text-fg-muted">
            建議全站促成 {COLLAB_LIMITS.reviewMinRealized} 件合作後再評估開放
            （目前{m.reviews_threshold_met ? '已達到' : '還沒達到'}）。目前{m.flags.collab_reviews ? '已開放' : '關閉'}。
          </p>
        </div>
        <Button
          variant="secondary"
          loading={busy === 'collab_reviews'}
          onClick={() => toggle('collab_reviews', !m.flags.collab_reviews)}
        >
          {m.flags.collab_reviews ? '關閉合作回顧' : '開放合作回顧'}
        </Button>
      </Card>

      <Card className="space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold text-fg">社團自己寫的能提供項目</h2>
          <p className="text-sm text-fg-muted">很多社團寫同一項時，考慮加成固定標籤。</p>
        </div>
        {m.custom_offers.length === 0 ? (
          <p className="text-sm text-fg-muted">還沒有社團自己寫。</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {m.custom_offers.map((c) => (
              <li key={c.text} className="flex justify-between py-2">
                <span className="text-fg">{c.text}</span>
                <span className="text-fg-muted">{c.clubs} 個社團</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
