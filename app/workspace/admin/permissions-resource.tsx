'use client';

import { useCallback, useEffect, useState } from 'react';
import { CButton } from '@coreui/react';
import { ListPagination } from '@/app/components/list-pagination';

export type Failure = { status: number; message: string };
export type Filters = { q: string; page: number; pageSize: number };
export const initialFilters: Filters = { q: '', page: 1, pageSize: 20 };

export function usePermissionResource<T>(url: string | null, onDenied: (failure: Failure) => void, refresh = 0) {
  const [revision, setRevision] = useState(0);
  const key = `${url ?? ''}#${revision}:${refresh}`;
  const [result, setResult] = useState<{ key: string; data?: T; error?: Failure }>({ key: '' });
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 15_000);
    void (async () => {
      try {
        const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
        const body = await response.json();
        if (!active) return;
        if (!response.ok) {
          const error = { status: response.status, message: typeof body.error === 'string' ? body.error : 'โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่' };
          setResult({ key, error });
          if (response.status === 401 || response.status === 403) onDenied(error);
        } else setResult({ key, data: body as T });
      } catch {
        if (active) setResult({ key, error: { status: 503, message: 'ติดต่อระบบไม่ได้ กรุณาลองใหม่' } });
      } finally {
        window.clearTimeout(timeout);
      }
    })();
    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [url, key, onDenied]);
  const current = result.key === key ? result : undefined;
  const retry = useCallback(() => setRevision(value => value + 1), []);
  return { data: current?.data, error: current?.error, pending: url !== null && !current, retry };
}

export function Pager({ filters, total, count, pending, label, onChange }: {
  filters: Filters; total: number; count: number; pending: boolean; label: string; onChange: (filters: Filters) => void;
}) {
  return <ListPagination
    total={total} page={filters.page} pageSize={filters.pageSize} count={count}
    pending={pending} label={label} className="permissions-footer" showLoading
    onPage={page => onChange({ ...filters, page })}
    onSize={pageSize => onChange({ ...filters, page: 1, pageSize })}
  />;
}

export function Feedback({ error, retry }: { error?: Failure; retry: () => void }) {
  if (!error) return null;
  return <div className="permissions-feedback" role="alert"><p className="text-danger mb-2">{error.message}</p><CButton type="button" color="secondary" variant="outline" onClick={retry}>ลองอีกครั้ง</CButton></div>;
}

