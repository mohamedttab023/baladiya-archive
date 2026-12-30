export const FILE_STATUS_MAP = {
  archived: { label: 'محفوظ نهائياً', tone: 'emerald' },
  active: { label: 'نشط (جاري)', tone: 'blue' },
  borrowed: { label: 'مُعار', tone: 'amber' },
  disposal: { label: 'مقترح للإتلاف', tone: 'rose' }
};

export const BOX_STATUS_MAP = {
  open: { label: 'مفتوحة', tone: 'emerald' },
  full: { label: 'ممتلئة', tone: 'amber' },
  closed: { label: 'مغلقة', tone: 'slate' }
};

export const DEPT_COLORS = [
  '#0f5c4d',
  '#1d4f91',
  '#7a4f1f',
  '#5b3f8c',
  '#8f303d',
  '#2e5d6b',
  '#3e6b35',
  '#945218'
];

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateAr(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('ar-DZ', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return iso;
  }
}

export function suggestNextFileNumber(deptCode, year, files) {
  const prefix = `${(deptCode || 'ARC').toUpperCase()}-${year}-`;
  let maxSeq = 0;
  for (const f of files) {
    if (String(f.file_number).startsWith(prefix)) {
      const tail = String(f.file_number).slice(prefix.length);
      const num = parseInt(tail, 10);
      if (!Number.isNaN(num) && num > maxSeq) maxSeq = num;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function suggestNextBoxCode(deptCode, boxes) {
  const prefix = `${(deptCode || 'ARC').toUpperCase()}-B`;
  let maxSeq = 0;
  for (const b of boxes) {
    if (String(b.box_code).startsWith(prefix)) {
      const tail = String(b.box_code).slice(prefix.length);
      const num = parseInt(tail, 10);
      if (!Number.isNaN(num) && num > maxSeq) maxSeq = num;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(2, '0')}`;
}

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildFilesCsv(files) {
  const headers = [
    'رقم الملف',
    'عنوان الملف',
    'المصلحة',
    'التبويب',
    'رمز العلبة',
    'الرف / الخزانة',
    'القاعة',
    'صاحب الملف / الجهة',
    'السنة',
    'تاريخ الملف',
    'الحالة',
    'مُعار إلى',
    'مدة الحفظ (سنة)',
    'كلمات مفتاحية',
    'ملاحظات'
  ];

  const rows = files.map((f) => [
    f.file_number,
    f.title,
    f.department_name,
    f.tab_name,
    f.box_code,
    f.shelf_code ? `${f.shelf_code} (${f.shelf_cabinet || ''} ${f.shelf_level || ''})`.trim() : '',
    f.shelf_room || '',
    f.concerned_party,
    f.year || '',
    f.file_date || '',
    FILE_STATUS_MAP[f.status]?.label || f.status,
    f.borrowed_by || '',
    f.retention_years || '',
    f.keywords || '',
    f.notes || ''
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}
