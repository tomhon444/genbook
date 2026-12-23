"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import CIcon from "@coreui/icons-react";
import { cilDescription, cilHome, cilPeople } from "@coreui/icons";

const items = [
  { href: "/workspace", label: "หน้าหลัก", icon: cilHome },
  { href: "/workspace/issuance", label: "หน้าออกเลขเอกสาร", icon: cilDescription },
];

export function WorkspaceNav() {
  const pathname = usePathname();
  const [access, setAccess] = useState({ pathname: '', allowed: false });
  useEffect(() => {
    const controller = new AbortController();
    const check = async () => {
      try {
        const response = await fetch('/api/admin/access', { cache: 'no-store', signal: controller.signal });
        const body = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) {
          const allowed = body?.canAccess === true;
          setAccess({ pathname, allowed });
          if ((response.ok && !allowed) || response.status === 401 || response.status === 403) {
            window.dispatchEvent(new CustomEvent('permissions-access-denied', { detail: { status: response.status === 401 ? 401 : 403 } }));
          }
        }
      } catch { if (!controller.signal.aborted) setAccess({ pathname, allowed: false }); }
    };
    const recheck = () => { setAccess({ pathname: '', allowed: false }); void check(); };
    void check();
    window.addEventListener('focus', recheck);
    window.addEventListener('permissions-access-changed', recheck);
    return () => { controller.abort(); window.removeEventListener('focus', recheck); window.removeEventListener('permissions-access-changed', recheck); };
  }, [pathname]);
  const visibleItems = access.pathname === pathname && access.allowed ? [...items, { href: '/workspace/admin', label: 'ข้อมูลหลัก', icon: cilPeople }] : items;
  return <nav className="x-topnav-nav" aria-label="หมวดหมู่งาน"><ul className="header-nav x-topnav-menu">{visibleItems.map(item => {
    const current = pathname === item.href || (item.href === '/workspace/admin' && pathname.startsWith('/workspace/admin/')) || (item.href === '/workspace' && pathname.startsWith('/workspace/documents/'));
    return <li className="nav-item" key={item.href}><Link className={current ? "nav-link active" : "nav-link"} href={item.href} prefetch={false} aria-current={current ? "page" : undefined}><CIcon icon={item.icon} size="sm" aria-hidden="true" /><span>{item.label}</span></Link></li>;
  })}</ul></nav>;
}
