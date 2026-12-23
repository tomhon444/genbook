import type { PermissionsCandidate } from '@/lib/genbookno/permissions';
import { canGrantStaff } from '@/lib/genbookno/permissions';

export default function StaffGrantButton({ person, globalUsage = false, disabled, label, onGrant }: {
  person: PermissionsCandidate; globalUsage?: boolean; disabled: boolean; label: string; onGrant: () => void;
}) {
  if (person.hasPermission === true) return <span className="x-pill x-pill-ok">มีสิทธิ์แล้ว</span>;
  if (globalUsage) return <span className="x-pill x-pill-info">ใช้ได้ทั่วไป</span>;
  if (!canGrantStaff(person)) return <span className="text-body-secondary">ยังตรวจสอบสิทธิ์ไม่ได้</span>;
  return <button type="button" className="btn btn-outline-primary btn-sm" disabled={disabled} onClick={onGrant} aria-label={`${label}ให้ ${person.displayName || 'ไม่พบชื่อบุคลากร'}`}>{label}</button>;
}
