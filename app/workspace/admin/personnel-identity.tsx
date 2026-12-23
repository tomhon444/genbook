'use client';

import Image from 'next/image';
import { useState } from 'react';
import type { PermissionsMember } from '@/lib/genbookno/permissions';

const placeholder = '/red-wyvern-ui-kit/img/user-placeholder.svg';

export function PersonnelPhoto({ uniStaffId }: { uniStaffId?: string | null }) {
  const [failed, setFailed] = useState(false);
  const identifier = uniStaffId?.trim();
  const photo = identifier && identifier.length <= 128
    ? `https://apis.eng.psu.ac.th/personnel/v1/photo/${encodeURIComponent(identifier)}.jpg` : null;
  return <Image className="permissions-person-photo" src={photo && !failed ? photo : placeholder} width={40} height={40} alt="" unoptimized referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

export default function PersonnelIdentity({ person }: { person: PermissionsMember }) {
  return <div className="permissions-person">
    <PersonnelPhoto key={person.uniStaffId ?? ''} uniStaffId={person.uniStaffId} />
    <div className="permissions-person-text">
      <span className="permissions-person-name" title={person.displayName}>{person.displayName || 'ไม่พบชื่อบุคลากร'}</span>
      <small className="permissions-person-department" title={person.departmentName}>{person.departmentName || 'ไม่พบข้อมูลหน่วยงาน'}</small>
    </div>
  </div>;
}
