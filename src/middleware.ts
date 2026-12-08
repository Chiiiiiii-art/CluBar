import { NextResponse, type NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import {
  isJudgeDemoEmail,
  isJudgeDemoWriteAllowed,
  JUDGE_DEMO_BLOCKED_MESSAGE,
} from '@/lib/judge-demo';

// 示範帳號是公開共用的，擋掉會改到共用社團資料的寫入，讓下一位評審看到一樣的畫面。
export async function middleware(req: NextRequest) {
  if (isJudgeDemoWriteAllowed(req.method, req.nextUrl.pathname)) return NextResponse.next();

  const token = await getToken({
    req,
    secret: process.env.AUTH_SECRET || 'clubar-local-dev-secret-not-for-prod',
    secureCookie: req.nextUrl.protocol === 'https:',
  }).catch(() => null);

  if (!isJudgeDemoEmail(token?.email)) return NextResponse.next();

  return NextResponse.json(
    { error: { code: 'DEMO_READ_ONLY', message: JUDGE_DEMO_BLOCKED_MESSAGE, details: {} } },
    { status: 403 }
  );
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|images/|favicon|icon|apple-icon).*)'],
};
