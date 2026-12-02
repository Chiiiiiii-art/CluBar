import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  auditLogs,
  campusProcedureTips,
  campusProcedures,
  clubHandoverNotes,
  clubHandovers,
  clubProcedureProgress,
  clubs,
  users,
  type ProcedurePhase,
} from '@/db/schema';
import { AppError } from '@/lib/errors';

// 同校社團共用的行政流程。根因：流程知識只在做過的人腦中、任期末才寫一次，且全校共通卻各社重學。
// 解法：照學期排好的同校清單＋各社每學期完成標記＋跑完當下留一句卡點（見 docs/competition/root-cause-5whys-2026-12.md）。

export const PROCEDURE_PHASES: ProcedurePhase[] = ['start', 'mid', 'end'];

export const PHASE_LABELS: Record<ProcedurePhase, string> = {
  start: '學期初',
  mid: '學期中',
  end: '學期末',
};

export const TIP_LIMITS = { min: 2, max: 300 } as const;

export interface TermPhase {
  academicYear: number;
  term: 1 | 2;
  phase: ProcedurePhase;
}

/**
 * 依台北時間推算學年、學期與目前階段。
 * 上學期 8–1 月（8–9 初、10–11 中、12–1 末）；下學期 2–7 月（2–3 初、4–5 中、6–7 末）。
 * shortcut: 用月份粗分階段，各校行事曆不同；之後有校方行事曆資料再改成依日期。
 */
export function currentTermPhase(now: Date = new Date()): TermPhase {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(now);
  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const roc = year - 1911;

  if (month >= 8 || month === 1) {
    const academicYear = month === 1 ? roc - 1 : roc;
    const phase: ProcedurePhase = month <= 1 || month >= 12 ? 'end' : month >= 10 ? 'mid' : 'start';
    return { academicYear, term: 1, phase };
  }
  const phase: ProcedurePhase = month <= 3 ? 'start' : month <= 5 ? 'mid' : 'end';
  return { academicYear: roc - 1, term: 2, phase };
}

export function termLabel(academicYear: number, term: 1 | 2): string {
  return `${academicYear}-${term}`;
}

/** 只接受 http(s) 網址；空字串視為沒有。 */
export function normalizeProcedureUrl(raw: string | null | undefined): string | null {
  const v = raw?.trim();
  if (!v) return null;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

export interface ProcedureTipDTO {
  id: string;
  body: string;
  created_at: string;
  from_my_club: boolean;
  mine: boolean;
}

export interface ProcedureDTO {
  id: string;
  phase: ProcedurePhase;
  title: string;
  office: string;
  url: string | null;
  how_to: string;
  done_this_term: { at: string; by_name: string; skipped: boolean } | null;
  last_done: { term: string; at: string } | null;
  tips: ProcedureTipDTO[];
}

export interface SchoolNoteDTO {
  id: string;
  venue_tips: string;
  hours_and_deadlines: string;
  contacts_and_vendors: string;
  created_at: string;
}

export interface ClubProceduresView {
  now: TermPhase & { term_label: string; phase_label: string };
  procedures: ProcedureDTO[];
  school_notes: SchoolNoteDTO[];
}

const TIPS_PER_PROCEDURE = 6;

export async function listClubProcedures(params: {
  clubId: string;
  universityId: string;
  viewerUserId: string;
  now?: Date;
}): Promise<ClubProceduresView> {
  const tp = currentTermPhase(params.now);

  const procs = await db
    .select()
    .from(campusProcedures)
    .where(eq(campusProcedures.universityId, params.universityId))
    .orderBy(campusProcedures.sortOrder, campusProcedures.createdAt);

  const ids = procs.map((p) => p.id);

  const [progressRows, tipRows, noteRows] = await Promise.all([
    ids.length
      ? db
          .select({
            procedureId: clubProcedureProgress.procedureId,
            academicYear: clubProcedureProgress.academicYear,
            term: clubProcedureProgress.term,
            doneAt: clubProcedureProgress.doneAt,
            skipped: clubProcedureProgress.skipped,
            byName: users.displayName,
          })
          .from(clubProcedureProgress)
          .innerJoin(users, eq(clubProcedureProgress.doneBy, users.id))
          .where(
            and(
              eq(clubProcedureProgress.clubId, params.clubId),
              inArray(clubProcedureProgress.procedureId, ids)
            )
          )
          .orderBy(desc(clubProcedureProgress.doneAt))
      : Promise.resolve([]),
    ids.length
      ? db
          .select()
          .from(campusProcedureTips)
          .where(inArray(campusProcedureTips.procedureId, ids))
          .orderBy(desc(campusProcedureTips.createdAt))
      : Promise.resolve([]),
    listSchoolHandoverNotes({ universityId: params.universityId, excludeClubId: params.clubId }),
  ]);

  const procedures: ProcedureDTO[] = procs.map((p) => {
    const mine = progressRows.filter((r) => r.procedureId === p.id);
    const thisTerm = mine.find((r) => r.academicYear === tp.academicYear && r.term === tp.term);
    const previous = mine.find(
      (r) => !r.skipped && !(r.academicYear === tp.academicYear && r.term === tp.term)
    );
    return {
      id: p.id,
      phase: p.phase,
      title: p.title,
      office: p.office,
      url: p.url,
      how_to: p.howTo,
      done_this_term: thisTerm
        ? { at: thisTerm.doneAt.toISOString(), by_name: thisTerm.byName, skipped: thisTerm.skipped }
        : null,
      last_done: previous
        ? {
            term: termLabel(previous.academicYear, previous.term as 1 | 2),
            at: previous.doneAt.toISOString(),
          }
        : null,
      tips: tipRows
        .filter((t) => t.procedureId === p.id)
        .slice(0, TIPS_PER_PROCEDURE)
        .map((t) => ({
          id: t.id,
          body: t.body,
          created_at: t.createdAt.toISOString(),
          from_my_club: t.clubId === params.clubId,
          mine: t.authorUserId === params.viewerUserId,
        })),
    };
  });

  return {
    now: { ...tp, term_label: termLabel(tp.academicYear, tp.term), phase_label: PHASE_LABELS[tp.phase] },
    procedures,
    school_notes: noteRows,
  };
}

/** 同校其他社團交接時同意去識別化分享的便條（不含社團與作者）。 */
export async function listSchoolHandoverNotes(params: {
  universityId: string;
  excludeClubId: string;
  limit?: number;
}): Promise<SchoolNoteDTO[]> {
  const rows = await db
    .select({
      id: clubHandoverNotes.id,
      venueTips: clubHandoverNotes.venueTips,
      hoursAndDeadlines: clubHandoverNotes.hoursAndDeadlines,
      contactsAndVendors: clubHandoverNotes.contactsAndVendors,
      createdAt: clubHandoverNotes.createdAt,
    })
    .from(clubHandoverNotes)
    .innerJoin(clubHandovers, eq(clubHandoverNotes.handoverId, clubHandovers.id))
    .innerJoin(clubs, eq(clubHandoverNotes.clubId, clubs.id))
    .where(
      and(
        eq(clubs.universityId, params.universityId),
        ne(clubHandoverNotes.clubId, params.excludeClubId),
        eq(clubHandovers.shareDeidentified, true),
        eq(clubHandovers.status, 'accepted')
      )
    )
    .orderBy(desc(clubHandoverNotes.createdAt))
    .limit(params.limit ?? 8);

  return rows
    .filter((r) => r.venueTips || r.hoursAndDeadlines || r.contactsAndVendors)
    .map((r) => ({
      id: r.id,
      venue_tips: r.venueTips,
      hours_and_deadlines: r.hoursAndDeadlines,
      contacts_and_vendors: r.contactsAndVendors,
      created_at: r.createdAt.toISOString(),
    }));
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function loadProcedureForClub(procedureId: string, universityId: string) {
  if (!UUID_RE.test(procedureId)) throw new AppError(404, 'PROCEDURE_NOT_FOUND', '找不到這個流程。');
  const [proc] = await db
    .select()
    .from(campusProcedures)
    .where(eq(campusProcedures.id, procedureId))
    .limit(1);
  if (!proc || proc.universityId !== universityId) {
    throw new AppError(404, 'PROCEDURE_NOT_FOUND', '找不到這個流程。');
  }
  return proc;
}

export async function setProcedureDone(params: {
  clubId: string;
  universityId: string;
  procedureId: string;
  userId: string;
  /** done：本學期跑完；skipped：本學期本社不用跑；open：取消標記。 */
  status: 'done' | 'skipped' | 'open';
  now?: Date;
}): Promise<void> {
  await loadProcedureForClub(params.procedureId, params.universityId);
  const tp = currentTermPhase(params.now);
  const key = and(
    eq(clubProcedureProgress.clubId, params.clubId),
    eq(clubProcedureProgress.procedureId, params.procedureId),
    eq(clubProcedureProgress.academicYear, tp.academicYear),
    eq(clubProcedureProgress.term, tp.term)
  );
  if (params.status !== 'open') {
    const skipped = params.status === 'skipped';
    await db
      .insert(clubProcedureProgress)
      .values({
        clubId: params.clubId,
        procedureId: params.procedureId,
        academicYear: tp.academicYear,
        term: tp.term,
        doneBy: params.userId,
        skipped,
      })
      .onConflictDoUpdate({
        target: [
          clubProcedureProgress.clubId,
          clubProcedureProgress.procedureId,
          clubProcedureProgress.academicYear,
          clubProcedureProgress.term,
        ],
        set: { skipped, doneBy: params.userId, doneAt: new Date() },
      });
  } else {
    await db.delete(clubProcedureProgress).where(key);
  }
}

export function validateTipBody(raw: string): string {
  const body = raw.trim().replace(/\s+\n/g, '\n');
  if (body.length < TIP_LIMITS.min || body.length > TIP_LIMITS.max) {
    throw new AppError(400, 'TIP_LENGTH', `提醒請寫 ${TIP_LIMITS.min}–${TIP_LIMITS.max} 個字。`);
  }
  return body;
}

export async function addProcedureTip(params: {
  clubId: string;
  universityId: string;
  procedureId: string;
  userId: string;
  body: string;
}): Promise<ProcedureTipDTO> {
  await loadProcedureForClub(params.procedureId, params.universityId);
  const body = validateTipBody(params.body);
  const [row] = await db
    .insert(campusProcedureTips)
    .values({
      procedureId: params.procedureId,
      clubId: params.clubId,
      authorUserId: params.userId,
      body,
    })
    .returning();
  return {
    id: row!.id,
    body: row!.body,
    created_at: row!.createdAt.toISOString(),
    from_my_club: true,
    mine: true,
  };
}

export async function deleteProcedureTip(params: {
  tipId: string;
  userId: string;
  isPlatformAdmin: boolean;
}): Promise<void> {
  if (!UUID_RE.test(params.tipId)) throw new AppError(404, 'TIP_NOT_FOUND', '找不到這則提醒。');
  const [tip] = await db
    .select()
    .from(campusProcedureTips)
    .where(eq(campusProcedureTips.id, params.tipId))
    .limit(1);
  if (!tip) throw new AppError(404, 'TIP_NOT_FOUND', '找不到這則提醒。');
  if (tip.authorUserId !== params.userId && !params.isPlatformAdmin) {
    throw new AppError(403, 'TIP_NOT_OWNER', '只能刪除自己寫的提醒。');
  }
  await db.transaction(async (tx) => {
    await tx.delete(campusProcedureTips).where(eq(campusProcedureTips.id, tip.id));
    await tx.insert(auditLogs).values({
      actorUserId: params.userId,
      action: 'procedure_tip_deleted',
      targetType: 'campus_procedure_tip',
      targetId: tip.id,
      metadata: { procedure_id: tip.procedureId, club_id: tip.clubId },
    });
  });
}

export async function addCampusProcedure(params: {
  universityId: string;
  userId: string;
  phase: ProcedurePhase;
  title: string;
  office?: string;
  url?: string | null;
  howTo?: string;
}): Promise<{ id: string }> {
  const title = params.title.trim();
  if (title.length < 2 || title.length > 60) {
    throw new AppError(400, 'PROCEDURE_TITLE', '流程名稱請寫 2–60 個字。');
  }
  if (params.url?.trim() && !normalizeProcedureUrl(params.url)) {
    throw new AppError(400, 'PROCEDURE_URL', '網址要以 https:// 開頭。');
  }
  const [maxRow] = await db
    .select({ max: sql<number>`coalesce(max(${campusProcedures.sortOrder}), 0)::int` })
    .from(campusProcedures)
    .where(
      and(eq(campusProcedures.universityId, params.universityId), eq(campusProcedures.phase, params.phase))
    );
  try {
    const [row] = await db
      .insert(campusProcedures)
      .values({
        universityId: params.universityId,
        phase: params.phase,
        sortOrder: (maxRow?.max ?? 0) + 10,
        title,
        office: (params.office ?? '').trim().slice(0, 60),
        url: normalizeProcedureUrl(params.url),
        howTo: (params.howTo ?? '').trim().slice(0, 1200),
        createdBy: params.userId,
      })
      .returning({ id: campusProcedures.id });
    return row!;
  } catch (err) {
    const e = err as { code?: string; cause?: { code?: string } };
    if (e.code === '23505' || e.cause?.code === '23505') {
      throw new AppError(409, 'PROCEDURE_EXISTS', '同校已經有同名的流程，直接在那一項寫提醒就好。');
    }
    throw err;
  }
}

/**
 * 首頁提示用：每個幹部社團在目前階段第一個還沒處理的流程名稱。
 * 只看目前階段，學期初不會被學期末的事情打擾。
 */
export async function nextOpenProcedureByClub(
  officerClubs: { clubId: string; universityId: string }[],
  now: Date = new Date()
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (officerClubs.length === 0) return result;
  const tp = currentTermPhase(now);
  const universityIds = [...new Set(officerClubs.map((c) => c.universityId))];
  const procs = await db
    .select({ id: campusProcedures.id, universityId: campusProcedures.universityId, title: campusProcedures.title })
    .from(campusProcedures)
    .where(and(inArray(campusProcedures.universityId, universityIds), eq(campusProcedures.phase, tp.phase)))
    .orderBy(campusProcedures.sortOrder, campusProcedures.createdAt);
  if (procs.length === 0) return result;
  const handled = await db
    .select({ clubId: clubProcedureProgress.clubId, procedureId: clubProcedureProgress.procedureId })
    .from(clubProcedureProgress)
    .where(
      and(
        inArray(
          clubProcedureProgress.clubId,
          officerClubs.map((c) => c.clubId)
        ),
        eq(clubProcedureProgress.academicYear, tp.academicYear),
        eq(clubProcedureProgress.term, tp.term)
      )
    );
  const done = new Set(handled.map((h) => `${h.clubId}:${h.procedureId}`));
  for (const c of officerClubs) {
    const next = procs.find((p) => p.universityId === c.universityId && !done.has(`${c.clubId}:${p.id}`));
    if (next) result.set(c.clubId, next.title);
  }
  return result;
}
