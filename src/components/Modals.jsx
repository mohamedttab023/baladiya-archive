import React, { useEffect, useState } from 'react';
import { X, Plus, Trash2, Printer, MapPin, AlertTriangle } from 'lucide-react';
import { DEPT_COLORS, suggestNextFileNumber, suggestNextBoxCode } from '../lib/helpers';

export function ModalShell({ title, wide = false, onClose, footer, children }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal-card ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h3>{title}</h3>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="إغلاق">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmModal({ title, message, confirmLabel = 'حذف نهائي', onConfirm, onClose }) {
  return (
    <ModalShell
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            إلغاء
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: 10,
            background: 'var(--tone-rose-bg)',
            color: 'var(--tone-rose-fg)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}
        >
          <AlertTriangle size={22} />
        </div>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7, color: 'var(--text-primary)' }}>{message}</p>
      </div>
    </ModalShell>
  );
}

export function DepartmentModal({ initial, onSave, onClose }) {
  const isEdit = Boolean(initial?.id);
  const [form, setForm] = useState({
    name: initial?.name || '',
    code: initial?.code || '',
    officer: initial?.officer || '',
    description: initial?.description || '',
    color: initial?.color || DEPT_COLORS[0],
    defaultTabName: 'ملفات عامة'
  });
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('يرجى إدخال اسم المصلحة');
    if (!form.code.trim()) return setError('يرجى إدخال رمز مختصر للمصلحة (مثال: CIV أو URB)');
    try {
      await onSave(form);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <ModalShell
      title={isEdit ? 'تعديل بيانات المصلحة' : 'إضافة مصلحة جديدة'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            إلغاء
          </button>
          <button type="submit" form="dept-form" className="btn btn-primary">
            {isEdit ? 'حفظ التعديلات' : 'إنشاء المصلحة'}
          </button>
        </>
      }
    >
      <form id="dept-form" onSubmit={submit} className="form-grid">
        {error && (
          <div className="form-group full">
            <div className="badge badge-rose" style={{ borderRadius: 8, padding: '8px 12px', width: '100%' }}>
              {error}
            </div>
          </div>
        )}
        <div className="form-group full">
          <label className="form-label">اسم المصلحة *</label>
          <input
            className="form-input"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="مثال: مصلحة الشؤون الاجتماعية"
            autoFocus
          />
        </div>
        <div className="form-group">
          <label className="form-label">الرمز المختصر (إنجليزي) *</label>
          <input
            className="form-input mono"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) })}
            placeholder="SOC"
          />
        </div>
        <div className="form-group">
          <label className="form-label">المسؤول عن المصلحة</label>
          <input
            className="form-input"
            value={form.officer}
            onChange={(e) => setForm({ ...form, officer: e.target.value })}
            placeholder="اسم المسؤول"
          />
        </div>
        {!isEdit && (
          <div className="form-group full">
            <label className="form-label">اسم التبويب الأول الافتراضي</label>
            <input
              className="form-input"
              value={form.defaultTabName}
              onChange={(e) => setForm({ ...form, defaultTabName: e.target.value })}
              placeholder="ملفات عامة"
            />
          </div>
        )}
        <div className="form-group full">
          <label className="form-label">وصف مختصر</label>
          <textarea
            className="form-textarea"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="نوع الوثائق والملفات المحفوظة بهذه المصلحة..."
          />
        </div>
        <div className="form-group full">
          <label className="form-label">لون تمييز المصلحة</label>
          <div className="color-picker-row">
            {DEPT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={`color-swatch ${form.color === c ? 'active' : ''}`}
                style={{ background: c }}
                onClick={() => setForm({ ...form, color: c })}
                aria-label={c}
              />
            ))}
          </div>
        </div>
      </form>
    </ModalShell>
  );
}

export function TabModal({ initial, departmentId, departments, onSave, onClose }) {
  const isEdit = Boolean(initial?.id);
  const [form, setForm] = useState({
    department_id: initial?.department_id || departmentId || departments[0]?.id || '',
    name: initial?.name || '',
    code: initial?.code || '',
    description: initial?.description || '',
    custom_fields: Array.isArray(initial?.custom_fields) ? [...initial.custom_fields] : []
  });
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [error, setError] = useState('');

  const addCustomField = () => {
    const label = newFieldLabel.trim();
    if (!label) return;
    const key = `f_${Date.now()}_${Math.floor(Math.random() * 100)}`;
    setForm((prev) => ({
      ...prev,
      custom_fields: [...prev.custom_fields, { key, label, type: 'text' }]
    }));
    setNewFieldLabel('');
  };

  const removeCustomField = (key) => {
    setForm((prev) => ({
      ...prev,
      custom_fields: prev.custom_fields.filter((f) => f.key !== key)
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('يرجى إدخال اسم التبويب');
    try {
      await onSave({
        ...form,
        department_id: Number(form.department_id)
      });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <ModalShell
      title={isEdit ? 'تعديل التبويب' : 'إضافة تبويب جديد للمصلحة'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            إلغاء
          </button>
          <button type="submit" form="tab-form" className="btn btn-primary">
            {isEdit ? 'حفظ التعديلات' : 'إضافة التبويب'}
          </button>
        </>
      }
    >
      <form id="tab-form" onSubmit={submit} className="form-grid">
        {error && (
          <div className="form-group full">
            <div className="badge badge-rose" style={{ borderRadius: 8, padding: '8px 12px', width: '100%' }}>
              {error}
            </div>
          </div>
        )}
        <div className="form-group full">
          <label className="form-label">المصلحة</label>
          <select
            className="form-select"
            value={form.department_id}
            disabled={isEdit}
            onChange={(e) => setForm({ ...form, department_id: e.target.value })}
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.code})
              </option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">اسم التبويب *</label>
          <input
            className="form-input"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="مثال: رخص البناء"
            autoFocus
          />
        </div>
        <div className="form-group">
          <label className="form-label">رمز مختصر (اختياري)</label>
          <input
            className="form-input mono"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) })}
            placeholder="PC"
          />
        </div>
        <div className="form-group full">
          <label className="form-label">وصف التبويب</label>
          <input
            className="form-input"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="ملاحظة قصيرة حول الوثائق ضمن هذا التبويب"
          />
        </div>
        <div className="form-group full">
          <label className="form-label">حقول إضافية مخصصة لهذا التبويب (اختياري)</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="form-input"
              value={newFieldLabel}
              onChange={(e) => setNewFieldLabel(e.target.value)}
              placeholder="مثال: رقم العقد، رقم الرخصة، الحي..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomField();
                }
              }}
            />
            <button type="button" className="btn btn-secondary" onClick={addCustomField}>
              <Plus size={15} /> إضافة حقل
            </button>
          </div>
          {form.custom_fields.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 8 }}>
              {form.custom_fields.map((cf) => (
                <span key={cf.key} className="badge badge-emerald" style={{ padding: '5px 10px' }}>
                  {cf.label}
                  <button
                    type="button"
                    onClick={() => removeCustomField(cf.key)}
                    style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', display: 'inline-flex', padding: 0 }}
                  >
                    <Trash2 size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </form>
    </ModalShell>
  );
}

export function ShelfModal({ initial, departments, onSave, onClose }) {
  const isEdit = Boolean(initial?.id);
  const [form, setForm] = useState({
    code: initial?.code || '',
    room: initial?.room || 'القاعة 1',
    cabinet: initial?.cabinet || '',
    shelf_level: initial?.shelf_level || '',
    capacity: initial?.capacity || 12,
    department_id: initial?.department_id || '',
    notes: initial?.notes || ''
  });
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!form.code.trim()) return setError('يرجى إدخال رمز الرف');
    try {
      await onSave(form);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <ModalShell
      title={isEdit ? 'تعديل بيانات الرف / الخزانة' : 'إضافة رف أو خزانة جديدة'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            إلغاء
          </button>
          <button type="submit" form="shelf-form" className="btn btn-primary">
            {isEdit ? 'حفظ التعديلات' : 'إضافة الرف'}
          </button>
        </>
      }
    >
      <form id="shelf-form" onSubmit={submit} className="form-grid">
        {error && (
          <div className="form-group full">
            <div className="badge badge-rose" style={{ borderRadius: 8, padding: '8px 12px', width: '100%' }}>
              {error}
            </div>
          </div>
        )}
        <div className="form-group">
          <label className="form-label">رمز الرف (فريد) *</label>
          <input
            className="form-input mono"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            placeholder="A1-03"
            autoFocus
          />
        </div>
        <div className="form-group">
          <label className="form-label">القاعة / الجناح</label>
          <input
            className="form-input"
            value={form.room}
            onChange={(e) => setForm({ ...form, room: e.target.value })}
            placeholder="القاعة 1"
          />
        </div>
        <div className="form-group">
          <label className="form-label">الخزانة</label>
          <input
            className="form-input"
            value={form.cabinet}
            onChange={(e) => setForm({ ...form, cabinet: e.target.value })}
            placeholder="خزانة A"
          />
        </div>
        <div className="form-group">
          <label className="form-label">مستوى الرف</label>
          <input
            className="form-input"
            value={form.shelf_level}
            onChange={(e) => setForm({ ...form, shelf_level: e.target.value })}
            placeholder="الرف 2"
          />
        </div>
        <div className="form-group">
          <label className="form-label">السعة القصوى (عدد العلب)</label>
          <input
            type="number"
            min="1"
            className="form-input mono"
            value={form.capacity}
            onChange={(e) => setForm({ ...form, capacity: e.target.value })}
          />
        </div>
        <div className="form-group">
          <label className="form-label">مصلحة مفضلة (اختياري)</label>
          <select
            className="form-select"
            value={form.department_id}
            onChange={(e) => setForm({ ...form, department_id: e.target.value })}
          >
            <option value="">مشترك بين المصالح</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div className="form-group full">
          <label className="form-label">ملاحظات الموقع</label>
          <textarea
            className="form-textarea"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="أي ملاحظات حول موقع أو حالة الرف..."
          />
        </div>
      </form>
    </ModalShell>
  );
}

export function BoxModal({ initial, defaultDeptId, departments, tabs, shelves, boxes, onSave, onClose }) {
  const isEdit = Boolean(initial?.id);
  const initialDeptId = initial?.department_id || defaultDeptId || departments[0]?.id || '';
  const initialDept = departments.find((d) => d.id === Number(initialDeptId));
  const [form, setForm] = useState({
    box_code: initial?.box_code || suggestNextBoxCode(initialDept?.code, boxes),
    department_id: initialDeptId,
    tab_id: initial?.tab_id || '',
    shelf_id: initial?.shelf_id || '',
    label: initial?.label || '',
    year_from: initial?.year_from || new Date().getFullYear(),
    year_to: initial?.year_to || new Date().getFullYear(),
    capacity: initial?.capacity || 50,
    status: initial?.status || 'open',
    notes: initial?.notes || ''
  });
  const [error, setError] = useState('');

  const deptTabs = tabs.filter((t) => t.department_id === Number(form.department_id));

  const onDeptChange = (newDeptId) => {
    const d = departments.find((item) => item.id === Number(newDeptId));
    setForm((prev) => ({
      ...prev,
      department_id: newDeptId,
      tab_id: '',
      box_code: isEdit ? prev.box_code : suggestNextBoxCode(d?.code, boxes)
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.box_code.trim()) return setError('يرجى إدخال رمز العلبة');
    if (!form.label.trim()) return setError('يرجى إدخال عنوان العلبة');
    try {
      await onSave(form);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <ModalShell
      title={isEdit ? 'تعديل علبة الأرشيف' : 'إنشاء علبة أرشيف جديدة'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            إلغاء
          </button>
          <button type="submit" form="box-form" className="btn btn-primary">
            {isEdit ? 'حفظ التعديلات' : 'حفظ العلبة'}
          </button>
        </>
      }
    >
      <form id="box-form" onSubmit={submit} className="form-grid">
        {error && (
          <div className="form-group full">
            <div className="badge badge-rose" style={{ borderRadius: 8, padding: '8px 12px', width: '100%' }}>
              {error}
            </div>
          </div>
        )}
        <div className="form-group">
          <label className="form-label">رمز العلبة (فريد) *</label>
          <input
            className="form-input mono"
            value={form.box_code}
            onChange={(e) => setForm({ ...form, box_code: e.target.value.toUpperCase() })}
            placeholder="CIV-B03"
            autoFocus
          />
        </div>
        <div className="form-group">
          <label className="form-label">المصلحة *</label>
          <select className="form-select" value={form.department_id} onChange={(e) => onDeptChange(e.target.value)}>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div className="form-group full">
          <label className="form-label">عنوان / محتوى العلبة *</label>
          <input
            className="form-input"
            value={form.label}
            onChange={(e) => setForm({ ...form, label: e.target.value })}
            placeholder="مثال: عقود الميلاد 2024 (جانفي - جوان)"
          />
        </div>
        <div className="form-group">
          <label className="form-label">التبويب (اختياري)</label>
          <select className="form-select" value={form.tab_id} onChange={(e) => setForm({ ...form, tab_id: e.target.value })}>
            <option value="">عام / جميع تبويبات المصلحة</option>
            {deptTabs.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">الرف / الخزانة</label>
          <select className="form-select" value={form.shelf_id} onChange={(e) => setForm({ ...form, shelf_id: e.target.value })}>
            <option value="">غير محددة بعد</option>
            {shelves.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.room} / {s.cabinet} {s.shelf_level}
              </option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">من سنة</label>
          <input
            type="number"
            className="form-input mono"
            value={form.year_from}
            onChange={(e) => setForm({ ...form, year_from: e.target.value })}
          />
        </div>
        <div className="form-group">
          <label className="form-label">إلى سنة</label>
          <input
            type="number"
            className="form-input mono"
            value={form.year_to}
            onChange={(e) => setForm({ ...form, year_to: e.target.value })}
          />
        </div>
        <div className="form-group">
          <label className="form-label">السعة القصوى (ملفات)</label>
          <input
            type="number"
            min="1"
            className="form-input mono"
            value={form.capacity}
            onChange={(e) => setForm({ ...form, capacity: e.target.value })}
          />
        </div>
        <div className="form-group">
          <label className="form-label">حالة العلبة</label>
          <select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="open">مفتوحة (تستقبل ملفات)</option>
            <option value="full">ممتلئة</option>
            <option value="closed">مغلقة / مختومة</option>
          </select>
        </div>
        <div className="form-group full">
          <label className="form-label">ملاحظات</label>
          <textarea
            className="form-textarea"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>
      </form>
    </ModalShell>
  );
}

export function FileModal({ initial, defaultDeptId, defaultTabId, departments, tabs, boxes, files, onSave, onClose }) {
  const isEdit = Boolean(initial?.id);
  const currentYear = new Date().getFullYear();
  const initialDeptId = initial?.department_id || defaultDeptId || departments[0]?.id || '';
  const initialDept = departments.find((d) => d.id === Number(initialDeptId));
  const [form, setForm] = useState({
    file_number: initial?.file_number || suggestNextFileNumber(initialDept?.code, currentYear, files),
    department_id: initialDeptId,
    tab_id: initial?.tab_id || defaultTabId || '',
    box_id: initial?.box_id || '',
    title: initial?.title || '',
    concerned_party: initial?.concerned_party || '',
    file_date: initial?.file_date || new Date().toISOString().slice(0, 10),
    year: initial?.year || currentYear,
    status: initial?.status || 'archived',
    retention_years: initial?.retention_years || 10,
    borrowed_by: initial?.borrowed_by || '',
    keywords: initial?.keywords || '',
    notes: initial?.notes || '',
    custom_values: initial?.custom_values ? { ...initial.custom_values } : {}
  });
  const [error, setError] = useState('');

  const deptTabs = tabs.filter((t) => t.department_id === Number(form.department_id));
  const deptBoxes = boxes.filter((b) => b.department_id === Number(form.department_id));
  const selectedTab = deptTabs.find((t) => t.id === Number(form.tab_id));
  const selectedBox = boxes.find((b) => b.id === Number(form.box_id));

  const onDeptChange = (newDeptId) => {
    const d = departments.find((item) => item.id === Number(newDeptId));
    setForm((prev) => ({
      ...prev,
      department_id: newDeptId,
      tab_id: '',
      box_id: '',
      file_number: isEdit ? prev.file_number : suggestNextFileNumber(d?.code, prev.year || currentYear, files)
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.file_number.trim()) return setError('يرجى إدخال رقم الملف');
    if (!form.title.trim()) return setError('يرجى إدخال عنوان / موضوع الملف');
    try {
      await onSave(form);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <ModalShell
      title={isEdit ? 'تعديل بيانات الملف المؤرشف' : 'أرشفة ملف جديد'}
      wide
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            إلغاء
          </button>
          <button type="submit" form="file-form" className="btn btn-primary">
            {isEdit ? 'حفظ التعديلات' : 'حفظ وأرشفة الملف'}
          </button>
        </>
      }
    >
      <form id="file-form" onSubmit={submit} className="form-grid">
        {error && (
          <div className="form-group full">
            <div className="badge badge-rose" style={{ borderRadius: 8, padding: '8px 12px', width: '100%' }}>
              {error}
            </div>
          </div>
        )}
        <div className="form-group">
          <label className="form-label">رقم الملف *</label>
          <input
            className="form-input mono"
            value={form.file_number}
            onChange={(e) => setForm({ ...form, file_number: e.target.value })}
            placeholder="CIV-2026-0001"
          />
        </div>
        <div className="form-group">
          <label className="form-label">المصلحة *</label>
          <select className="form-select" value={form.department_id} onChange={(e) => onDeptChange(e.target.value)}>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div className="form-group full">
          <label className="form-label">عنوان / موضوع الملف *</label>
          <input
            className="form-input"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="مثال: رخصة بناء سكن فردي — تجزئة النصر"
            autoFocus
          />
        </div>
        <div className="form-group">
          <label className="form-label">التبويب / التصنيف</label>
          <select className="form-select" value={form.tab_id} onChange={(e) => setForm({ ...form, tab_id: e.target.value })}>
            <option value="">بدون تبويب محدد</option>
            {deptTabs.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">العلبة الحاضنة</label>
          <select className="form-select" value={form.box_id} onChange={(e) => setForm({ ...form, box_id: e.target.value })}>
            <option value="">غير موضوع في علبة بعد</option>
            {deptBoxes.map((b) => (
              <option key={b.id} value={b.id}>
                {b.box_code} — {b.label} {b.shelf_code ? `(${b.shelf_code})` : ''}
              </option>
            ))}
          </select>
        </div>

        {selectedBox && (
          <div className="form-group full">
            <div className="location-pill" style={{ padding: '8px 12px', fontSize: 12.5, background: 'var(--brand-soft)', borderColor: 'var(--brand)', color: 'var(--brand)' }}>
              <MapPin size={14} />
              <strong>الموقع الفعلي التلقائي:</strong>
              <span>{selectedBox.shelf_room || 'قاعة غير محددة'}</span>
              <span>▸</span>
              <span>{selectedBox.shelf_code ? `${selectedBox.shelf_code} (${selectedBox.shelf_cabinet} ${selectedBox.shelf_level})` : 'رف غير محدد'}</span>
              <span>▸</span>
              <span className="mono">{selectedBox.box_code}</span>
            </div>
          </div>
        )}

        <div className="form-group">
          <label className="form-label">صاحب الملف / الجهة المعنية</label>
          <input
            className="form-input"
            value={form.concerned_party}
            onChange={(e) => setForm({ ...form, concerned_party: e.target.value })}
            placeholder="اسم المواطن، الموظف، أو المؤسسة"
          />
        </div>
        <div className="form-group">
          <label className="form-label">تاريخ الملف</label>
          <input
            type="date"
            className="form-input"
            value={form.file_date}
            onChange={(e) => {
              const v = e.target.value;
              setForm({ ...form, file_date: v, year: v ? Number(v.slice(0, 4)) : form.year });
            }}
          />
        </div>
        <div className="form-group">
          <label className="form-label">حالة الملف</label>
          <select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="archived">محفوظ نهائياً</option>
            <option value="active">نشط (جاري)</option>
            <option value="borrowed">مُعار (خارج الأرشيف)</option>
            <option value="disposal">مقترح للإتلاف</option>
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">مدة الحفظ (بالسنوات)</label>
          <input
            type="number"
            min="1"
            className="form-input mono"
            value={form.retention_years}
            onChange={(e) => setForm({ ...form, retention_years: e.target.value })}
          />
        </div>

        {form.status === 'borrowed' && (
          <div className="form-group full">
            <label className="form-label">الجهة أو الشخص المستعير</label>
            <input
              className="form-input"
              value={form.borrowed_by}
              onChange={(e) => setForm({ ...form, borrowed_by: e.target.value })}
              placeholder="مثال: مصلحة التعمير — المهندس المكلف"
            />
          </div>
        )}

        {selectedTab?.custom_fields?.length > 0 &&
          selectedTab.custom_fields.map((cf) => (
            <div className="form-group" key={cf.key}>
              <label className="form-label">{cf.label}</label>
              <input
                className="form-input"
                value={form.custom_values?.[cf.key] || ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    custom_values: { ...form.custom_values, [cf.key]: e.target.value }
                  })
                }
              />
            </div>
          ))}

        <div className="form-group full">
          <label className="form-label">كلمات مفتاحية (لتسهيل البحث السريع)</label>
          <input
            className="form-input"
            value={form.keywords}
            onChange={(e) => setForm({ ...form, keywords: e.target.value })}
            placeholder="مثال: رخصة، تجاري، 2024، حي النصر"
          />
        </div>
        <div className="form-group full">
          <label className="form-label">ملاحظات إضافية</label>
          <textarea
            className="form-textarea"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>
      </form>
    </ModalShell>
  );
}

export function BoxLabelModal({ box, settings, onPrint, onClose }) {
  return (
    <ModalShell
      title="بطاقة علبة الأرشيف (جاهزة للطباعة)"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            إغلاق
          </button>
          <button type="button" className="btn btn-primary" onClick={onPrint}>
            <Printer size={16} /> طباعة البطاقة
          </button>
        </>
      }
    >
      <div className="print-label-card">
        <div className="print-label-header">
          <h4>ولاية {settings.wilaya || '—'} • {settings.municipality_name || 'البلدية'}</h4>
          <h2>مصلحة الأرشيف البلدي</h2>
        </div>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#4e635e' }}>رمز العلبة</div>
        <div className="print-label-boxcode">{box.box_code}</div>
        <div style={{ fontSize: 18, fontWeight: 800, marginTop: 8 }}>{box.label}</div>

        <div className="print-label-grid">
          <div className="print-label-cell">
            <span>المصلحة</span>
            <strong>{box.department_name || '—'}</strong>
          </div>
          <div className="print-label-cell">
            <span>التبويب / الصنف</span>
            <strong>{box.tab_name || 'عام'}</strong>
          </div>
          <div className="print-label-cell">
            <span>القاعة / الخزانة / الرف</span>
            <strong>
              {box.shelf_code ? `${box.shelf_room} — ${box.shelf_cabinet} — ${box.shelf_level} (${box.shelf_code})` : 'غير محدد'}
            </strong>
          </div>
          <div className="print-label-cell">
            <span>الفترة الزمنية</span>
            <strong className="mono">
              {box.year_from || '—'} {box.year_to && box.year_to !== box.year_from ? `- ${box.year_to}` : ''}
            </strong>
          </div>
          <div className="print-label-cell">
            <span>عدد الملفات داخل العلبة</span>
            <strong className="mono">
              {box.file_count} / {box.capacity}
            </strong>
          </div>
          <div className="print-label-cell">
            <span>مسؤول الأرشيف</span>
            <strong>{settings.archive_director || 'رئيس مصلحة الأرشيف'}</strong>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
