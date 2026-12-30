import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { FileSpreadsheet, UploadCloud, CheckCircle2, AlertCircle, Layers } from 'lucide-react';
import { ModalShell } from './Modals';

const FIELD_DEFS = [
  { key: 'title', label: 'عنوان / موضوع الملف *', hints: ['موضوع', 'عنوان', 'وثيقة', 'محتوى', 'تسمية', 'objet', 'titre', 'intitule', 'intitulé', 'designation', 'désignation', 'subject', 'title'] },
  { key: 'file_number', label: 'رقم الملف (اختياري — يُولَّد تلقائياً)', hints: ['رقم الملف', 'رقم التسجيل', 'الرقم', 'رقم', 'عدد', 'n°', 'no', 'num', 'ref', 'réf', 'code', 'dossier'] },
  { key: 'tab_name', label: 'التبويب / الصنف / النوع', hints: ['تبويب', 'تصنيف', 'صنف', 'نوع', 'قسم', 'فئة', 'categorie', 'catégorie', 'type', 'rubrique', 'category'] },
  { key: 'box_code', label: 'العلبة / رقم العلبة', hints: ['علبة', 'صندوق', 'boite', 'boîte', 'carton', 'box'] },
  { key: 'shelf_code', label: 'الرف / الخزانة / الموقع', hints: ['رف', 'خزانة', 'موقع', 'قاعة', 'جناح', 'rayon', 'etagere', 'étagère', 'armoire', 'emplacement', 'shelf'] },
  { key: 'concerned_party', label: 'صاحب الملف / المواطن / الجهة', hints: ['صاحب', 'معني', 'مواطن', 'اسم', 'لقب', 'جهة', 'مؤسسة', 'مستفيد', 'مالك', 'nom', 'interesse', 'intéressé', 'beneficiaire', 'bénéficiaire', 'proprietaire', 'owner'] },
  { key: 'year', label: 'السنة', hints: ['سنة', 'عام', 'annee', 'année', 'exercice', 'year'] },
  { key: 'file_date', label: 'تاريخ الملف', hints: ['تاريخ', 'date'] },
  { key: 'status', label: 'الحالة', hints: ['حالة', 'وضعية', 'statut', 'etat', 'état', 'status'] },
  { key: 'keywords', label: 'كلمات مفتاحية', hints: ['مفتاحية', 'كلمات', 'وسوم', 'keywords', 'tags', 'mots'] },
  { key: 'notes', label: 'ملاحظات', hints: ['ملاحظ', 'بيان', 'observation', 'remarque', 'note'] }
];

function normalizeHeader(h) {
  return String(h || '')
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F]/g, '') // remove Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه');
}

function autoDetectMapping(headers) {
  const mapping = {};
  const used = new Set();

  for (const field of FIELD_DEFS) {
    let bestCol = '';
    let bestScore = 0;

    for (const h of headers) {
      if (used.has(h)) continue;
      const norm = normalizeHeader(h);
      if (!norm) continue;

      for (const hint of field.hints) {
        const nh = normalizeHeader(hint);
        let score = 0;
        if (norm === nh) score = 100;
        else if (norm.includes(nh)) score = 60 + nh.length;
        if (score > bestScore) {
          bestScore = score;
          bestCol = h;
        }
      }
    }

    if (bestCol) {
      mapping[field.key] = bestCol;
      used.add(bestCol);
    } else {
      mapping[field.key] = '';
    }
  }

  return mapping;
}

function parseSheetToObjects(ws, sheetName) {
  const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', blankrows: false });
  if (!matrix.length) return { headers: [], rows: [] };

  // Find the header row (first row with at least 2 non-empty cells)
  let headerIdx = 0;
  for (let i = 0; i < Math.min(matrix.length, 10); i++) {
    const nonEmpty = matrix[i].filter((c) => String(c ?? '').trim() !== '').length;
    if (nonEmpty >= 2) {
      headerIdx = i;
      break;
    }
  }

  const rawHeaders = matrix[headerIdx].map((h, i) => String(h ?? '').trim() || `عمود ${i + 1}`);
  const rows = [];
  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const arr = matrix[r];
    if (!arr || !arr.some((c) => String(c ?? '').trim() !== '')) continue;
    const obj = { __sheet: sheetName };
    rawHeaders.forEach((h, i) => {
      let val = arr[i];
      if (val instanceof Date) {
        val = val.toISOString().slice(0, 10);
      }
      obj[h] = val !== undefined && val !== null ? String(val).trim() : '';
    });
    rows.push(obj);
  }

  return { headers: rawHeaders, rows };
}

export function ImportExcelModal({ defaultDeptId, departments, tabs, onImport, onClose }) {
  const inputRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [workbook, setWorkbook] = useState(null);
  const [sheetNames, setSheetNames] = useState([]);
  const [selectedSheet, setSelectedSheet] = useState('__ALL__');
  const [useSheetAsTab, setUseSheetAsTab] = useState(true);

  const [deptId, setDeptId] = useState(defaultDeptId || departments[0]?.id || '');
  const [defaultTabId, setDefaultTabId] = useState('');

  const [mapping, setMapping] = useState({});
  const [options, setOptions] = useState({
    auto_create_tabs: true,
    auto_create_shelves: true,
    auto_create_boxes: true,
    auto_box_if_missing: true,
    box_capacity: 50,
    prefix_box_with_dept: true,
    skip_duplicates: true,
    default_room: 'القاعة الرئيسية'
  });

  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);

  const deptTabs = useMemo(
    () => tabs.filter((t) => t.department_id === Number(deptId)),
    [tabs, deptId]
  );

  const parsedData = useMemo(() => {
    if (!workbook) return { headers: [], rows: [] };
    const targets = selectedSheet === '__ALL__' ? sheetNames : [selectedSheet];
    const headerSet = new Set();
    const allRows = [];

    for (const sName of targets) {
      const ws = workbook.Sheets[sName];
      if (!ws) continue;
      const { headers, rows } = parseSheetToObjects(ws, sName);
      headers.forEach((h) => headerSet.add(h));
      allRows.push(...rows);
    }

    return { headers: [...headerSet], rows: allRows };
  }, [workbook, sheetNames, selectedSheet]);

  const loadFile = (file) => {
    if (!file) return;
    setError('');
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const wb = XLSX.read(data, { type: 'array', cellDates: true });
        if (!wb.SheetNames.length) {
          setError('ملف Excel فارغ ولا يحتوي على أي أوراق.');
          return;
        }
        setWorkbook(wb);
        setSheetNames(wb.SheetNames);
        setFileName(file.name);
        setSelectedSheet(wb.SheetNames.length > 1 ? '__ALL__' : wb.SheetNames[0]);

        const firstWs = wb.Sheets[wb.SheetNames[0]];
        const { headers } = parseSheetToObjects(firstWs, wb.SheetNames[0]);
        setMapping(autoDetectMapping(headers));
      } catch (err) {
        setError(`تعذر قراءة ملف Excel: ${err.message}`);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleSheetChange = (val) => {
    setSelectedSheet(val);
    if (workbook) {
      const sName = val === '__ALL__' ? sheetNames[0] : val;
      const ws = workbook.Sheets[sName];
      if (ws) {
        const { headers } = parseSheetToObjects(ws, sName);
        setMapping(autoDetectMapping(headers));
      }
    }
  };

  const normalizedRows = useMemo(() => {
    return parsedData.rows.map((r) => {
      const titleCol = mapping.title;
      const fallbackTitle = titleCol
        ? r[titleCol]
        : Object.entries(r)
            .filter(([k]) => k !== '__sheet')
            .map(([, v]) => v)
            .find((v) => String(v || '').trim().length > 0) || '';

      const mappedTab = mapping.tab_name ? r[mapping.tab_name] : '';
      const tabName = mappedTab || (useSheetAsTab && sheetNames.length > 1 ? r.__sheet : '');

      return {
        file_number: mapping.file_number ? r[mapping.file_number] : '',
        title: fallbackTitle,
        tab_name: tabName,
        box_code: mapping.box_code ? r[mapping.box_code] : '',
        shelf_code: mapping.shelf_code ? r[mapping.shelf_code] : '',
        concerned_party: mapping.concerned_party ? r[mapping.concerned_party] : '',
        year: mapping.year ? r[mapping.year] : '',
        file_date: mapping.file_date ? r[mapping.file_date] : '',
        status: mapping.status ? r[mapping.status] : '',
        keywords: mapping.keywords ? r[mapping.keywords] : '',
        notes: mapping.notes ? r[mapping.notes] : ''
      };
    });
  }, [parsedData.rows, mapping, useSheetAsTab, sheetNames.length]);

  const validCount = normalizedRows.filter((r) => String(r.title || '').trim().length > 0).length;

  const handleConfirmImport = async () => {
    if (!deptId) return setError('يرجى اختيار المصلحة المستهدفة');
    if (!validCount) return setError('لا توجد صفوف صالحة تحتوي على عنوان أو موضوع للملف.');
    if (!mapping.title) return setError('يرجى تحديد عمود «عنوان / موضوع الملف» على الأقل.');

    setImporting(true);
    setError('');
    try {
      await onImport({
        department_id: Number(deptId),
        rows: normalizedRows,
        options: {
          ...options,
          default_tab_id: defaultTabId ? Number(defaultTabId) : null
        }
      });
    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء الاستيراد');
      setImporting(false);
    }
  };

  return (
    <ModalShell
      title="استيراد ودمج جداول Excel وتنظيمها تلقائياً"
      wide
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={importing}>
            إلغاء
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleConfirmImport}
            disabled={!workbook || importing || validCount === 0}
          >
            <CheckCircle2 size={16} />
            {importing ? 'جارٍ الدمج والتنظيم...' : `دمج وتنظيم ${validCount} ملف`}
          </button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {error && (
          <div className="badge badge-rose" style={{ borderRadius: 8, padding: '9px 12px', width: '100%', display: 'flex', gap: 8 }}>
            <AlertCircle size={15} /> {error}
          </div>
        )}

        {/* Step 1: Dropzone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            loadFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => inputRef.current?.click()}
          style={{
            border: '2px dashed var(--brand)',
            background: 'var(--brand-soft)',
            borderRadius: 12,
            padding: workbook ? '14px 18px' : '28px 20px',
            textAlign: 'center',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            flexDirection: workbook ? 'row' : 'column'
          }}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            style={{ display: 'none' }}
            onChange={(e) => loadFile(e.target.files?.[0])}
          />
          {workbook ? (
            <>
              <FileSpreadsheet size={24} color="var(--brand)" />
              <div style={{ textAlign: 'right', flex: 1 }}>
                <strong style={{ display: 'block', fontSize: 13.5 }}>{fileName}</strong>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {sheetNames.length} ورقة • {parsedData.rows.length} صف مكتشف (اضغط لتغيير الملف)
                </span>
              </div>
            </>
          ) : (
            <>
              <UploadCloud size={36} color="var(--brand)" />
              <div>
                <strong style={{ display: 'block', fontSize: 15 }}>اضغط لاختيار ملف Excel أو اسحبه إلى هنا</strong>
                <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  يدعم ملفات .xlsx و .xls و .csv العربية بالكامل — يمكنك رفع جدول واحد أو عدة أوراق ودمجها دفعة واحدة
                </span>
              </div>
            </>
          )}
        </div>

        {/* Step 2: Target department & sheet */}
        {workbook && (
          <>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">المصلحة المستهدفة *</label>
                <select
                  className="form-select"
                  value={deptId}
                  onChange={(e) => {
                    setDeptId(e.target.value);
                    setDefaultTabId('');
                  }}
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">ورقة Excel المراد استيرادها</label>
                <select className="form-select" value={selectedSheet} onChange={(e) => handleSheetChange(e.target.value)}>
                  {sheetNames.length > 1 && <option value="__ALL__">دمج جميع الأوراق معاً ({sheetNames.length})</option>}
                  {sheetNames.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">تبويب افتراضي (إن لم يوجد عمود تبويب)</label>
                <select className="form-select" value={defaultTabId} onChange={(e) => setDefaultTabId(e.target.value)}>
                  <option value="">بدون تبويب افتراضي</option>
                  {deptTabs.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">القاعة الافتراضية للرفوف الجديدة</label>
                <input
                  className="form-input"
                  value={options.default_room}
                  onChange={(e) => setOptions({ ...options, default_room: e.target.value })}
                />
              </div>
            </div>

            {/* Step 3: Smart Column Mapping */}
            <div className="panel" style={{ marginBottom: 0 }}>
              <div className="panel-header" style={{ padding: '10px 14px' }}>
                <h4 className="panel-title" style={{ fontSize: 13.5 }}>
                  <Layers size={15} /> مطابقة أعمدة الجدول (تلقائية — يمكنك تعديل أي عمود)
                </h4>
              </div>
              <div className="panel-body" style={{ padding: 14 }}>
                <div className="form-grid">
                  {FIELD_DEFS.map((field) => (
                    <div className="form-group" key={field.key}>
                      <label className="form-label" style={{ fontSize: 12 }}>
                        {field.label}
                      </label>
                      <select
                        className="form-select"
                        style={{ padding: '7px 10px', fontSize: 12.5 }}
                        value={mapping[field.key] || ''}
                        onChange={(e) => setMapping({ ...mapping, [field.key]: e.target.value })}
                      >
                        <option value="">— غير مرتبط —</option>
                        {parsedData.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Step 4: Auto-organization rules */}
            <div
              style={{
                background: 'var(--bg-surface-alt)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 10,
                padding: 14,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: 10,
                fontSize: 12.5
              }}
            >
              {sheetNames.length > 1 && (
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
                  <input type="checkbox" checked={useSheetAsTab} onChange={(e) => setUseSheetAsTab(e.target.checked)} />
                  استخدام اسم كل ورقة كـ «تبويب» تلقائياً
                </label>
              )}
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={options.auto_create_tabs}
                  onChange={(e) => setOptions({ ...options, auto_create_tabs: e.target.checked })}
                />
                إنشاء التبويبات الجديدة تلقائياً
              </label>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={options.auto_create_shelves}
                  onChange={(e) => setOptions({ ...options, auto_create_shelves: e.target.checked })}
                />
                إنشاء الرفوف الجديدة تلقائياً
              </label>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={options.auto_create_boxes}
                  onChange={(e) => setOptions({ ...options, auto_create_boxes: e.target.checked })}
                />
                إنشاء العلب وربطها بالرفوف تلقائياً
              </label>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={options.prefix_box_with_dept}
                  onChange={(e) => setOptions({ ...options, prefix_box_with_dept: e.target.checked })}
                />
                تنظيم رموز العلب ببادئة المصلحة (مثل CIV-B01)
              </label>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={options.skip_duplicates}
                  onChange={(e) => setOptions({ ...options, skip_duplicates: e.target.checked })}
                />
                تخطي الملفات المكررة (نفس رقم الملف)
              </label>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer', gridColumn: '1 / -1' }}>
                <input
                  type="checkbox"
                  checked={options.auto_box_if_missing}
                  onChange={(e) => setOptions({ ...options, auto_box_if_missing: e.target.checked })}
                />
                إذا لم يوجد عمود للعلبة، وزّع الملفات تلقائياً في علب مرقمة بسعة:
                <input
                  type="number"
                  min="5"
                  max="500"
                  className="form-input mono"
                  style={{ width: 72, padding: '3px 8px' }}
                  value={options.box_capacity}
                  onChange={(e) => setOptions({ ...options, box_capacity: e.target.value })}
                />
                ملف/علبة
              </label>
            </div>

            {/* Step 5: Live Preview */}
            <div className="panel" style={{ marginBottom: 0 }}>
              <div className="panel-header" style={{ padding: '10px 14px' }}>
                <h4 className="panel-title" style={{ fontSize: 13.5 }}>
                  معاينة قبل الاستيراد (أول 6 صفوف من أصل {normalizedRows.length})
                </h4>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>رقم الملف</th>
                      <th>الموضوع / العنوان</th>
                      <th>التبويب</th>
                      <th>العلبة</th>
                      <th>الرف</th>
                      <th>صاحب الملف</th>
                      <th>السنة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {normalizedRows.slice(0, 6).map((r, idx) => (
                      <tr key={idx}>
                        <td className="mono">{r.file_number || '(تلقائي)'}</td>
                        <td>{r.title || '—'}</td>
                        <td>{r.tab_name || '—'}</td>
                        <td className="mono">{r.box_code || (options.auto_box_if_missing ? '(توزيع تلقائي)' : '—')}</td>
                        <td className="mono">{r.shelf_code || '—'}</td>
                        <td>{r.concerned_party || '—'}</td>
                        <td className="mono">{r.year || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </ModalShell>
  );
}
