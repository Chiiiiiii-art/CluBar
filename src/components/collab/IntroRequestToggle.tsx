'use client';

import { useEffect, useState } from 'react';

/** SRS-COL-041: opt in to being named as a shared member who can be asked for an intro. Off by default. */
export function IntroRequestToggle() {
  const [value, setValue] = useState<boolean | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/me/collab-settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setValue(j ? Boolean(j.allow_intro_requests) : null))
      .catch(() => setValue(null));
  }, []);

  if (value === null) return null;

  async function toggle(next: boolean) {
    const prev = value;
    setValue(next);
    setErr(null);
    const res = await fetch('/api/me/collab-settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ allow_intro_requests: next }),
    });
    if (!res.ok) {
      setValue(prev);
      setErr('設定沒有存好，請稍後再試。');
    }
  }

  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-fg-secondary">
        <input
          type="checkbox"
          className="h-4 w-4 accent-brand"
          checked={value}
          onChange={(e) => void toggle(e.target.checked)}
        />
        我同時在兩個社團時，其他社團幹部可以看到我的名字並請我幫忙引介（預設關閉）
      </label>
      {err && <p className="text-sm font-bold text-danger-fg">{err}</p>}
    </div>
  );
}
