import { useState } from 'react';
export function usePagination<T>(rows: T[], filterKey: string, size = 50) {
  const [selection, setSelection] = useState({ key: filterKey, page: 0 });
  const last = Math.max(0, Math.ceil(rows.length / size) - 1);
  const page = selection.key === filterKey ? Math.min(selection.page, last) : 0;
  return {
    rows: rows.slice(page * size, (page + 1) * size),
    total: rows.length, page, last, size,
    go: (next: number) => setSelection({ key: filterKey, page: Math.max(0, Math.min(next, last)) }),
  };
}
export function Pagination({ total, page, last, size, go }: { total: number; page: number; last: number; size: number; go: (n: number) => void }) {
  return <div className="flex flex-wrap items-center justify-between gap-2 border-t p-3 text-sm" aria-label="דפדוף">
    <span>{total ? page * size + 1 : 0}–{Math.min((page + 1) * size, total)} מתוך {total.toLocaleString()}</span>
    <div className="flex gap-2 items-center">
      <button className="border rounded px-3 py-1 disabled:opacity-40" disabled={page === 0} onClick={() => go(page - 1)}>הקודם</button>
      <span>{page + 1} / {last + 1}</span>
      <button className="border rounded px-3 py-1 disabled:opacity-40" disabled={page === last} onClick={() => go(page + 1)}>הבא</button>
    </div>
  </div>;
}
