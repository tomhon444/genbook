'use client';

import Link from 'next/link';
import { useLayoutEffect, useRef } from 'react';

export default function AdminNav({ administrator, current }: { administrator: boolean; current: 'appointments' | 'types' | 'permissions' | 'books' | 'series' }) {
  const navRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const nav = navRef.current;
    const header = nav?.closest('.x-topnav-shell')?.querySelector('.workspace-header');
    const main = nav?.closest('main');
    if (!nav || !header || !main) return;

    // The main navigation wraps on narrow screens; use its actual height.
    const updateOffset = () => nav.style.setProperty('--admin-nav-offset', `${header.getBoundingClientRect().height}px`);
    updateOffset();
    const observer = new ResizeObserver(updateOffset);
    observer.observe(header, { box: 'border-box' });

    let frame = 0;
    const revealFocus = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || nav.contains(target) || target.closest('dialog, .modal')) return;

      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (document.activeElement !== target || !target.matches(':focus-visible')) return;
        const { top, bottom } = target.getBoundingClientRect();
        const navBottom = nav.getBoundingClientRect().bottom;
        if (bottom > 0 && top < navBottom) {
          window.scrollBy({ top: top - navBottom - 4, behavior: 'instant' });
        }
      });
    };
    main.addEventListener('focusin', revealFocus);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      main.removeEventListener('focusin', revealFocus);
    };
  }, []);

  const items = [...(administrator ? [
    { key: 'appointments', href: '/workspace/admin/access-levels', label: 'ระดับสิทธิ์การใช้งาน' },
    { key: 'types', href: '/workspace/admin/types', label: 'ประเภทหนังสือ' },
    { key: 'books', href: '/workspace/admin/books', label: 'เลขที่หนังสือ' },
    { key: 'series', href: '/workspace/admin/series', label: 'เลขที่หนังสือ-หน่วยงาน' },
  ] : []), { key: 'permissions', href: '/workspace/admin?view=users', label: 'เลขที่หนังสือ-ผู้ใช้งาน' }];
  return <nav ref={navRef} className="admin-nav nav nav-underline mb-4 flex-wrap" aria-label="ข้อมูลหลัก">{items.map(item => <Link key={item.key} href={item.href} prefetch={false} className={`nav-link${item.key === current ? ' active' : ''}`} aria-current={item.key === current ? 'page' : undefined}>{item.label}</Link>)}</nav>;
}
