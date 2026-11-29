import { NextResponse } from 'next/server';
import { formatTaipeiDate } from '@/lib/academic-year';
import { requireSchoolAdmin } from '@/lib/auth/guards';
import { CLUB_HEALTH_FLAG_LABELS } from '@/lib/constants';
import { toCsv } from '@/lib/csv';
import { AppError, handleApiError } from '@/lib/errors';
import { listUniversityClubHealth } from '@/lib/services/school-console';

const day = (iso: string | null) => (iso ? formatTaipeiDate(iso) : '無紀錄');

export async function GET(req: Request) {
  try {
    const user = await requireSchoolAdmin();
    // Platform admins pick a school with ?university_id=; school admins always get their own.
    const universityId =
      user.platformRole === 'platform_admin'
        ? new URL(req.url).searchParams.get('university_id')
        : user.managedUniversityId;
    if (!universityId) throw new AppError(400, 'UNIVERSITY_REQUIRED', '請指定學校。');

    const rows = await listUniversityClubHealth(universityId);
    const csv = toCsv(
      ['社團名稱', '類別', '最近動態日', '最近換屆日', '狀態'],
      rows.map((r) => [
        r.name,
        r.categoryLabel,
        day(r.lastActivityAt),
        day(r.lastHandoverAt),
        r.flags.length ? r.flags.map((f) => CLUB_HEALTH_FLAG_LABELS[f]).join('、') : '正常',
      ])
    );
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="club-status.csv"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
