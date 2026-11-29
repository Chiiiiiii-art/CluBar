'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Handshake } from 'lucide-react';
import { Button, ButtonLink, Card } from '@/components/ui';
import {
  CollabProfileBody,
  ProposalDialog,
  type CollabProfileDTO,
  type ProposerClub,
} from './CollabShared';

interface CardData {
  profile?: CollabProfileDTO;
  is_own_officer?: boolean;
  partnerships: { title: string; url: string; target_label: string; other_club: { slug: string; name: string } }[];
  viewer_clubs: ProposerClub[];
  club_id: string;
}

/** Club page: read-only collab card (SRS-COL-UI-01), co-signed partnerships, and a propose action. */
export function ClubCollabCard({ slug, clubName }: { slug: string; clubName: string }) {
  const [data, setData] = useState<CardData | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    fetch(`/api/clubs/${slug}/collab-profile`)
      .then((res) => res.json())
      .then((j) => setData(j?.club_id ? j : null))
      .catch(() => setData(null));
  }, [slug]);

  if (!data) return null;
  const profile = data.profile && (data.profile.is_open || data.is_own_officer) ? data.profile : null;
  const canPropose = data.viewer_clubs.length > 0;
  if (!profile && !canPropose && data.partnerships.length === 0) return null;
  const shared = data.viewer_clubs.filter((c) => (c.shared_member_count ?? 0) > 0);

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-fg">合作名片</h2>
        {data.is_own_officer && (
          <ButtonLink href={`/clubs/${slug}/manage?tab=collab`} variant="ghost" size="md">
            編輯合作名片
          </ButtonLink>
        )}
      </div>

      {profile ? (
        <>
          {!profile.is_open && <p className="text-sm text-fg-subtle">目前沒有開放合作，只有本社幹部看得到這張名片。</p>}
          <CollabProfileBody profile={profile} />
        </>
      ) : (
        canPropose && <p className="text-sm text-fg-secondary">{clubName} 還沒公開合作名片，但你們還是可以直接提出合作。</p>
      )}

      {shared.map((c) => (
        <p key={c.id} className="text-sm text-fg-secondary">
          {c.name} 和{clubName}有 {c.shared_member_count} 位共同社員
        </p>
      ))}

      {data.partnerships.length > 0 && (
        <div className="space-y-1">
          <p className="text-sm font-bold text-fg">一起合作過</p>
          <ul className="space-y-0.5 text-sm text-fg-secondary">
            {data.partnerships.map((p) => (
              <li key={p.url + p.other_club.slug}>
                和
                <Link href={`/clubs/${p.other_club.slug}`} className="mx-1 font-semibold text-brand-soft-fg hover:underline">
                  {p.other_club.name}
                </Link>
                的{p.target_label}：
                <Link href={p.url} className="font-semibold text-brand-soft-fg hover:underline">
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {canPropose && !data.is_own_officer && (
        <Button icon={<Handshake className="h-4 w-4" aria-hidden="true" />} onClick={() => setOpen(true)}>
          提出合作
        </Button>
      )}

      {open && (
        <ProposalDialog
          open
          onClose={() => setOpen(false)}
          toClub={{ id: data.club_id, name: clubName }}
          fromClubs={data.viewer_clubs}
          defaultTags={profile?.offer_tags ?? []}
        />
      )}
    </Card>
  );
}
