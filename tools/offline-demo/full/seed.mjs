import { createHash } from 'node:crypto';

const names = {
  owner: 'มะลิ ตัวอย่าง', peer: 'กานต์ สมมติ', other: 'อรุณ ตัวอย่าง',
  manager: 'เมฆ สมมติ', admin: 'แก้ว สาธิต',
};
const topics = ['ขอเชิญประชุม', 'แจ้งกำหนดการอบรม', 'สรุปผลการดำเนินงาน', 'ขอใช้ห้องประชุม'];
const digest = data => createHash('sha256').update(data).digest('hex');

// ASCII-only, one-page PDF. Compute byte offsets rather than shipping a binary asset.
function samplePdf() {
  const stream = 'BT /F1 22 Tf 50 700 Td (DEMO - Offline document sample) Tj ET\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
  ];
  let pdf = '%PDF-1.4\n';
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  objects.forEach((object, i) => {
    xref += `${String(pdf.length).padStart(10, '0')} 00000 n \n`;
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  return Buffer.from(`${pdf}${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`);
}

export function seed() {
  const departments = [{id: '1', name: 'หน่วยงานตัวอย่าง ก'}, {id: '2', name: 'หน่วยงานตัวอย่าง ข'}];
  const positions = [{id: 'position:1', name: 'ผู้อำนวยการหน่วยงานสาธิต'}];
  const staff = new Map(Object.entries(names).map(([staffId, displayName]) => {
    const department = departments[staffId === 'other' ? 1 : 0];
    return [staffId, {staffId, displayName, departmentId: department.id, departmentName: department.name}];
  }));
  const books = [], legacy = [], pdfs = new Map();
  const sample = samplePdf(), sha256 = digest(sample), sourceSha256 = digest('demo-legacy');
  const people = [...staff.values()];
  const count = 25 * people.length;
  for (let i = 0; i < count * 2; i++) {
    const {staffId, displayName, departmentId, departmentName} = people[i % people.length];
    const index = Math.floor((i % count) / people.length);
    const mainNumber = i + 1, id = String(mainNumber);
    const confidential = index % 6 === 0;
    const documentDate = i < count || index < 16 ? '2026-12-17' : '2026-12-18';
    const common = {
      staffId, departmentId, seriesId: '1', mainNumber, subNumber: 0,
      ownerId: staffId, ownerName: displayName, ownerDepartmentId: departmentId, ownerDepartmentName: departmentName,
      number: `DEMO/${String(mainNumber).padStart(4, '0')}`, numberYear: 2569, documentDate,
      subject: `${confidential ? 'วาระลับ' : topics[index % topics.length]} ตัวอย่าง ${id} · ${displayName}`,
      confidential, cancelled: false, pdfPending: false,
    };
    if (i < count) {
      legacy.push({...common, sourceId: id, sourceSha256, details: {
        recipients: [{sourceId: id, text: 'หัวหน้าหน่วยงานตัวอย่าง'}],
        destinations: [{sourceId: id, kind: 'external', value: 'องค์กรสมมติ'}],
        signer: {kind: 'staff', typeCode: '2', reference: staffId}, legacyActorId: staffId,
        recordedAtText: `${documentDate} 08:00:00`, updatedAtText: null,
        timestampTimeZone: 'unverified', attachmentVerification: 'unverified',
      }});
      continue;
    }
    const issuedAt = `${documentDate}T09:${String(index).padStart(2, '0')}:0${i % people.length}+07:00`;
    const pdfWaived = !confidential && index % 5 === 0;
    if (!pdfWaived) pdfs.set(id, Buffer.from(sample));
    books.push({...common, id, issuanceKind: 'normal', issuedAt, allocationStatus: 'allocated',
      recipient: 'หัวหน้าหน่วยงานตัวอย่าง', recipientDepartmentIds: ['2'], recipientDepartments: [{...departments[1]}],
      externalOrganization: '', signer: positions[0].id, signerName: positions[0].name,
      hasPdf: !pdfWaived, pdfWaived, cancelReason: '', version: 2,
      audit: [
        {actorId: staffId, event: 'issued', createdAt: issuedAt, details: {number: common.number}},
        {actorId: staffId, event: pdfWaived ? 'pdf_waived' : 'pdf_attached', createdAt: issuedAt,
          details: {previousVersion: 1, version: 2, ...(!pdfWaived && {sha256, bytes: sample.length})}},
      ],
    });
  }
  return {staff, departments, positions, books, legacy, pdfs, audit: [],
    administrators: new Set(['admin']), managers: new Map([['1', new Set(['admin', 'manager'])]])};
}
