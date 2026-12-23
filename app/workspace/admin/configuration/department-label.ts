import type { ConfigurationReferences } from '@/lib/genbookno/configuration';

// Legacy records may store several department IDs in one comma-separated field.
export function departmentLabel(value: string, departments: ConfigurationReferences['departments'] = []) {
  return value.split(',').map(id => id.trim()).filter(Boolean).map(id => {
    if (id === '*') return 'ทุกหน่วยงาน';
    const name = departments.find(department => department.id === id)?.name.trim();
    return name && name !== id && !/^\p{Decimal_Number}+$/u.test(name) ? name : 'ไม่พบชื่อหน่วยงาน';
  }).join(', ') || '—';
}
