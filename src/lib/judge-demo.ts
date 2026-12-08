// 評審示範帳號：免 OAuth 一鍵登入成美術社社長，只開放不會弄壞共用資料的寫入。
export const JUDGE_DEMO_EMAIL = (process.env.JUDGE_DEMO_EMAIL || 'ncu-photo-editor@ncu.edu.tw').toLowerCase();
export const JUDGE_DEMO_CLUB_SLUG = process.env.JUDGE_DEMO_CLUB_SLUG || 'ncu-art';

export function isJudgeDemoEnabled() {
  return process.env.JUDGE_DEMO_DISABLED !== 'true';
}

export function isJudgeDemoEmail(email: unknown) {
  return typeof email === 'string' && email.toLowerCase() === JUDGE_DEMO_EMAIL;
}

const ALLOWED_WRITES: Array<[method: string, pattern: RegExp]> = [
  ['POST', /^\/api\/auth\//], // 登入、登出
  ['POST', /^\/(login|me)$/], // 登入、登出的 server action
  ['POST', /^\/api\/ai\/draft-from-raw$/], // 海報 AI 辨識（只回傳草稿，不寫入）
  ['POST', /^\/api\/media\/sas$/], // 上傳海報圖取得暫存網址
  ['POST', /^\/api\/discover\/query$/],
  ['POST', /^\/api\/onboarding\/recommend$/],
  ['POST', /^\/api\/events\/[^/]+\/(poll-vote|rsvp)$/],
  ['DELETE', /^\/api\/events\/[^/]+\/rsvp$/],
];

export function isJudgeDemoWriteAllowed(method: string, pathname: string) {
  const m = method.toUpperCase();
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return true;
  return ALLOWED_WRITES.some(([am, re]) => am === m && re.test(pathname));
}

export const JUDGE_DEMO_BLOCKED_MESSAGE = '示範帳號不能修改社團資料。想完整試用，請用自己的帳號登入並建立社團。';

export const JUDGE_DEMO_DISPLAY_NAME = '示範帳號（美術社社長）';
