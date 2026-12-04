import { z } from 'zod';
import { COLLAB_FORMAT_SLUGS, COLLAB_LIMITS, COLLAB_TAG_SLUGS } from '@/lib/collab';

export const collabTagSchema = z.enum(COLLAB_TAG_SLUGS);
export const collabTargetTypeSchema = z.enum(['event', 'together_jam']);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式應為 YYYY-MM-DD');

export const profileSchema = z
  .object({
    is_open: z.boolean(),
    visibility: z.enum(['officers_only', 'public']).default('officers_only'),
    offer_tags: z.array(collabTagSchema).max(COLLAB_LIMITS.profileTags, '能提供最多 8 個'),
    offer_custom: z
      .array(z.string().trim().min(1).max(COLLAB_LIMITS.offerCustomLength, '自填項目每個最多 12 字'))
      .max(COLLAB_LIMITS.offerCustom, '自填項目最多 5 個')
      .default([]),
    seek_tags: z.array(collabTagSchema).max(COLLAB_LIMITS.profileTags, '在找最多 8 個').default([]),
    formats: z.array(z.enum(COLLAB_FORMAT_SLUGS)).max(6).default([]),
    available_from: day.nullable().default(null),
    available_until: day.nullable().default(null),
    pitch: z.string().trim().max(COLLAB_LIMITS.pitch, '一句話說明最多 80 字').default(''),
    showcase: z
      .array(z.object({ type: z.enum(['post', 'event', 'together_item']), id: z.string().uuid() }))
      .max(COLLAB_LIMITS.showcase, '代表作品最多 3 件')
      .default([]),
    push_enabled: z.boolean().default(true),
    radar_opt_out: z.boolean().default(false),
  })
  .refine(
    (v) => !v.available_from || !v.available_until || v.available_from <= v.available_until,
    { message: '可合作期間的開始日要早於結束日', path: ['available_until'] }
  );

export const needSchema = z.object({
  club_id: z.string().uuid(),
  target_type: collabTargetTypeSchema,
  target_id: z.string().uuid(),
  tag_ids: z.array(collabTagSchema).max(COLLAB_LIMITS.needTags, '這次缺什麼最多選 5 個'),
  note: z.string().trim().max(COLLAB_LIMITS.needNote, '說明最多 80 字').default(''),
});

export const proposalSchema = z.object({
  from_club_id: z.string().uuid(),
  to_club_id: z.string().uuid(),
  what: z.string().trim().min(5, '想做什麼至少 5 字').max(COLLAB_LIMITS.proposalWhat, '想做什麼最多 200 字'),
  need_tag_ids: z
    .array(collabTagSchema)
    .min(1, '至少選 1 個需要對方的項目')
    .max(COLLAB_LIMITS.proposalTags, '最多選 5 個'),
  planned_period: z.string().trim().max(40).optional().nullable(),
  ref_type: collabTargetTypeSchema.optional().nullable(),
  ref_id: z.string().uuid().optional().nullable(),
});
