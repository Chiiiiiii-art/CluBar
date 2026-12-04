'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Handshake } from 'lucide-react';
import { COLLAB_TAGS, collabTagLabels } from '@/lib/collab';
import { Button, Card, EmptyState, Field, Notice, Select } from '@/components/ui';
import { CollabRadarSection } from './CollabRadarSection';
import {
  CollabProfileBody,
  ProposalDialog,
  apiJson,
  type CollabProfileDTO,
  type ProposerClub,
} from './CollabShared';

interface CaseDTO {
  id: string;
  host: { id: string; slug: string; name: string; university_short_name: string };
  partner: { id: string; slug: string; name: string; university_short_name: string };
  title: string;
  url: string;
  format: string;
  tags: string[];
  ended_at: string;
  reviews: { club_id: string; body: string }[] | null;
}

/** SRS-COL-UI-02 「找合作」: all domains by default, filter by offer/seek tags; plus case cards. */
export function FindCollabTab() {
  const [offer, setOffer] = useState('');
  const [seek, setSeek] = useState('');
  const [profiles, setProfiles] = useState<CollabProfileDTO[] | null>(null);
  const [cases, setCases] = useState<CaseDTO[]>([]);
  const [viewerClubs, setViewerClubs] = useState<ProposerClub[]>([]);
  const [proposeTo, setProposeTo] = useState<CollabProfileDTO | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const q = new URLSearchParams();
    if (offer) q.set('offer', offer);
    if (seek) q.set('seek', seek);
    apiJson<{ profiles: CollabProfileDTO[]; cases: CaseDTO[]; viewer_clubs: ProposerClub[] }>(
      `/api/collab/browse?${q.toString()}`
    )
      .then((j) => {
        setProfiles(j.profiles);
        setCases(j.cases);
        setViewerClubs(j.viewer_clubs);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : '讀取失敗'));
  }, [offer, seek]);

  const ownIds = new Set(viewerClubs.map((c) => c.id));

  return (
    <div className="space-y-6">
      <CollabRadarSection viewerClubs={viewerClubs} />

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="找能提供…的社團">
          {(p) => (
            <Select {...p} value={offer} onChange={(e) => setOffer(e.target.value)}>
              <option value="">不限</option>
              {COLLAB_TAGS.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="找正在找…的社團">
          {(p) => (
            <Select {...p} value={seek} onChange={(e) => setSeek(e.target.value)}>
              <option value="">不限</option>
              {COLLAB_TAGS.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      {profiles !== null && viewerClubs.length === 0 && (
        <Notice tone="info">有些社團的合作名片只給其他社團的幹部看。以認證社團幹部身分登入後，可以看到更多並提出合作。</Notice>
      )}
      {err && <Notice tone="danger">{err}</Notice>}

      {profiles === null ? (
        <p className="text-sm text-fg-muted">讀取中…</p>
      ) : profiles.length === 0 ? (
        <EmptyState
          title="還沒有符合條件的合作名片"
          description="幹部可以到社團後台的「合作」分頁開一張名片，讓別的社團知道你們能提供什麼。"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {profiles.map((p) => (
            <Card key={p.club.id} className="flex flex-col gap-3">
              <Link
                href={`/clubs/${p.club.slug}`}
                className="inline-flex min-h-11 items-center font-display text-base font-bold text-fg hover:underline"
              >
                {p.club.university_short_name} {p.club.name}
              </Link>
              <CollabProfileBody profile={p} />
              {viewerClubs.length > 0 && !ownIds.has(p.club.id) && (
                <div className="mt-auto border-t-2 border-line pt-3">
                  <Button
                    variant="secondary"
                    icon={<Handshake className="h-4 w-4" aria-hidden="true" />}
                    onClick={() => setProposeTo(p)}
                  >
                    提出合作
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {cases.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fg">合作案例</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {cases.map((c) => (
              <Card key={c.id} className="space-y-2">
                <p className="text-sm font-bold text-fg-secondary">
                  <Link href={`/clubs/${c.host.slug}`} className="hover:underline">
                    {c.host.university_short_name} {c.host.name}
                  </Link>
                  {' × '}
                  <Link href={`/clubs/${c.partner.slug}`} className="hover:underline">
                    {c.partner.university_short_name} {c.partner.name}
                  </Link>
                </p>
                <Link href={c.url} className="inline-flex min-h-11 items-center font-display text-base font-bold text-fg hover:underline">
                  {c.title}
                </Link>
                <p className="text-sm text-fg-secondary">合作形式：{c.format}</p>
                {c.tags.length > 0 && <p className="text-sm text-fg-secondary">用到：{collabTagLabels(c.tags)}</p>}
                {c.reviews && c.reviews.length > 0 && (
                  <ul className="space-y-2 border-t-2 border-line pt-2 text-sm text-fg-secondary">
                    {c.reviews.map((r) => (
                      <li key={r.club_id}>
                        <span className="font-bold text-fg">
                          {r.club_id === c.host.id ? c.host.name : c.partner.name}：
                        </span>
                        {r.body}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </div>
        </section>
      )}

      {proposeTo && (
        <ProposalDialog
          open
          onClose={() => setProposeTo(null)}
          toClub={proposeTo.club}
          fromClubs={viewerClubs}
          defaultTags={proposeTo.offer_tags}
        />
      )}
    </div>
  );
}
