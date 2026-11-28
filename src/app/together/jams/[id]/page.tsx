import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { db, isDatabaseConfigured } from '@/db';
import { clubMemberships } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth/guards';
import { getJamDetail, type JamDetail } from '@/lib/services/jams';
import { JamDetailClient } from '@/components/JamDetailClient';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function load(id: string, viewerId: string | null): Promise<JamDetail | null> {
  if (!isDatabaseConfigured() || !UUID.test(id)) return null;
  return getJamDetail(id, viewerId).catch(() => null);
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const jam = await load(id, null);
  if (!jam) return { title: '找不到這場 Jam｜CluBar' };
  return {
    title: `${jam.title}｜跨校 Jam｜CluBar`,
    description: `${jam.host_club.university_short_name} ${jam.host_club.name}主辦：${jam.summary}`.slice(0, 160),
  };
}

export default async function JamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const jam = await load(id, user?.id ?? null);
  if (!jam) notFound();

  let isHostOfficer = false;
  if (user) {
    const [m] = await db
      .select({ role: clubMemberships.role })
      .from(clubMemberships)
      .where(
        and(
          eq(clubMemberships.clubId, jam.host_club.id),
          eq(clubMemberships.userId, user.id),
          isNull(clubMemberships.endedAt),
          inArray(clubMemberships.role, ['owner', 'editor'])
        )
      )
      .limit(1);
    isHostOfficer = Boolean(m);
  }

  return (
    <JamDetailClient
      jam={jam}
      viewer={{
        isLoggedIn: Boolean(user),
        isCampusVerified: Boolean(user?.campusVerifiedAt),
        isHostOfficer,
      }}
    />
  );
}
