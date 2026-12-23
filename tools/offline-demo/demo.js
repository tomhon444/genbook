const byId = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const dateFormat = new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium' });
const examples = [
  ['ขอเชิญประชุมวางแผนการจัดกิจกรรมวิชาการ', 'งานสารบรรณ'],
  ['ขออนุมัติจัดอบรมการใช้ห้องปฏิบัติการ', 'งานวิชาการ'],
  ['แจ้งกำหนดการตรวจสอบครุภัณฑ์ประจำปี', 'งานพัสดุ'],
  ['ขอความอนุเคราะห์วิทยากรโครงการเปิดบ้านวิศวกรรม', 'งานกิจการนักศึกษา'],
  ['ขอใช้ห้องสำหรับนำเสนอผลงานนักศึกษา', 'งานวิชาการ'],
  ['รายงานผลการดำเนินงานโครงการพัฒนาบุคลากร', 'งานสารบรรณ'],
];
const demoNumber = n => `DEMO-${String(n).padStart(3, '0')}`;
let rows = [];
let grid;

function details(row) {
  byId('number').textContent = row.number;
  byId('meta').textContent = `${row.kind} · ${row.unit} · ${dateFormat.format(row.date)}`;
  byId('title').textContent = `เรื่อง ${row.subject}`;
  byId('to').textContent = `เรียน ${row.recipient || '–'}`;
  dialog.showModal();
}

function numberCell({data}) {
  const button = document.createElement('button');
  button.className = 'btn btn-link';
  button.textContent = data.number;
  button.onclick = () => details(data);
  return button;
}

function refresh() {
  const query = byId('search').value.trim().toLowerCase();
  const matches = rows.filter(row => [row.number, row.subject, row.unit, row.kind]
    .some(value => value.toLowerCase().includes(query)));
  grid.setGridOption('rowData', matches);
  byId('count').textContent = `พบ ${matches.length} จาก ${rows.length} รายการ`;
}

function showForm(open) {
  byId('issue').reset();
  byId('success').hidden = true;
  byId('list').hidden = open;
  byId('issue').hidden = !open;
  byId('new').classList.toggle('active',open);
  byId('home').classList.toggle('active',!open);
  if (open) byId('subject').focus();
}

byId('enter').onclick = () => {
  rows = examples.map(([subject,unit],i) => ({
    number: demoNumber(examples.length-i), subject, unit,
    date: Date.now() - i * 86400000,
    kind: i === 3 ? 'หนังสือภายนอก' : 'หนังสือภายใน',
    recipient: 'หัวหน้าหน่วยงานตัวอย่าง',
  }));
  byId('login').hidden = true;
  byId('workspace').hidden = false;
  byId('search').value = '';
  showForm(false);
  grid = window.agGrid.createGrid(byId('grid'), {
    theme: window.UIKIT.gridTheme().withParams({rowHeight: 52}),
    localeText: window.UIKIT.gridLocale,
    defaultColDef: window.UIKIT.defaultColDef,
    columnDefs: [
      {field:'number', headerName:'เลขหนังสือ', minWidth:145, cellRenderer:numberCell},
      {field:'date', headerName:'วันที่', minWidth:140, valueFormatter: p => dateFormat.format(p.value)},
      {field:'subject', headerName:'เรื่อง', minWidth:300, flex:3, tooltipField:'subject'},
      {field:'kind', headerName:'ประเภท', minWidth:160},
      {field:'unit', headerName:'หน่วยงาน', minWidth:180},
    ],
  });
  refresh();
};
byId('search').oninput = refresh;
byId('close').onclick = () => dialog.close();
byId('new').onclick = byId('create').onclick = () => showForm(true);
byId('home').onclick = byId('cancel').onclick = () => showForm(false);
byId('exit').onclick = () => {
  grid.destroy();
  rows = [];
  for (const id of ['number', 'meta', 'title', 'to', 'success']) byId(id).textContent = '';
  byId('search').value = '';
  byId('issue').reset();
  byId('workspace').hidden = true;
  byId('login').hidden = false;
};
byId('issue').onsubmit = event => {
  event.preventDefault();
  const subject = byId('subject').value.trim();
  if (!subject || byId('issue').hidden) return;
  const number = demoNumber(rows.length+1);
  rows.unshift({number, subject, date:Date.now(), unit:'งานสารบรรณ',
    kind:byId('kind').value, recipient:byId('recipient').value.trim()});
  showForm(false);
  byId('search').value = '';
  grid.resetColumnState();
  refresh();
  grid.ensureIndexVisible(0,'top');
  byId('success').textContent = `ออกเลขจำลอง ${number} สำเร็จ`;
  byId('success').hidden = false;
};
