// Unified client API: uses real Electron + SQLite IPC when running as desktop .exe,
// and falls back to localStorage persistence when previewed in a browser.

const STORAGE_KEY = 'baladiya_archive_browser_db_v1';

function createInitialBrowserState() {
  const ts = new Date().toISOString();
  return {
    settings: {
      municipality_name: 'بلدية نموذجية',
      wilaya: 'الجزائر',
      archive_director: 'رئيس مصلحة الأرشيف',
      theme: 'light',
      last_backup_at: ''
    },
    departments: [
      { id: 1, name: 'مصلحة الحالة المدنية', code: 'CIV', description: 'أرشيف عقود الميلاد، الزواج، الوفاة، والدفاتر العائلية', officer: 'مسؤول الحالة المدنية', color: '#0f5c4d', icon: 'users', sort_order: 0, created_at: ts },
      { id: 2, name: 'مصلحة التعمير والبناء', code: 'URB', description: 'ملفات رخص البناء، الهدم، المطابقة، والتجزئة', officer: 'مهندس التعمير', color: '#1d4f91', icon: 'building', sort_order: 1, created_at: ts },
      { id: 3, name: 'مصلحة الموارد البشرية', code: 'HR', description: 'الملفات الإدارية للموظفين، القرارات، والتوظيف', officer: 'رئيس مكتب المستخدمين', color: '#7a4f1f', icon: 'briefcase', sort_order: 2, created_at: ts },
      { id: 4, name: 'مصلحة المالية والمحاسبة', code: 'FIN', description: 'الميزانية البلدية، الحوالات، والفواتير السنوية', officer: 'رئيس مصلحة المالية', color: '#5b3f8c', icon: 'wallet', sort_order: 3, created_at: ts },
      { id: 5, name: 'مصلحة الصفقات العمومية', code: 'PRC', description: 'دفاتر الشروط، العقود، ومحاضر لجنة الصفقات', officer: 'مكتب الصفقات', color: '#8f303d', icon: 'file-signature', sort_order: 4, created_at: ts },
      { id: 6, name: 'الأمانة العامة والمداولات', code: 'SEC', description: 'محاضر مداولات المجلس الشعبي البلدي، المراسلات، والقرارات', officer: 'الأمين العام للبلدية', color: '#2e5d6b', icon: 'landmark', sort_order: 5, created_at: ts }
    ],
    tabs: [
      { id: 1, department_id: 1, name: 'عقود الميلاد', code: 'NAIS', description: '', custom_fields: [{ key: 'act_no', label: 'رقم العقد', type: 'text' }], sort_order: 0, created_at: ts },
      { id: 2, department_id: 1, name: 'عقود الزواج', code: 'MAR', description: '', custom_fields: [{ key: 'act_no', label: 'رقم العقد', type: 'text' }], sort_order: 1, created_at: ts },
      { id: 3, department_id: 1, name: 'عقود الوفاة', code: 'DEC', description: '', custom_fields: [{ key: 'act_no', label: 'رقم العقد', type: 'text' }], sort_order: 2, created_at: ts },
      { id: 4, department_id: 1, name: 'الدفاتر العائلية', code: 'FAM', description: '', custom_fields: [], sort_order: 3, created_at: ts },
      { id: 5, department_id: 2, name: 'رخص البناء', code: 'PC', description: '', custom_fields: [{ key: 'permit_no', label: 'رقم الرخصة', type: 'text' }, { key: 'district', label: 'الحي / الموقع', type: 'text' }], sort_order: 0, created_at: ts },
      { id: 6, department_id: 2, name: 'شهادات المطابقة', code: 'CC', description: '', custom_fields: [{ key: 'district', label: 'الحي / الموقع', type: 'text' }], sort_order: 1, created_at: ts },
      { id: 7, department_id: 2, name: 'رخص الهدم', code: 'PD', description: '', custom_fields: [], sort_order: 2, created_at: ts },
      { id: 8, department_id: 3, name: 'الملفات الإدارية للموظفين', code: 'EMP', description: '', custom_fields: [{ key: 'matricule', label: 'رقم التسجيل', type: 'text' }], sort_order: 0, created_at: ts },
      { id: 9, department_id: 3, name: 'قرارات التوظيف والترقية', code: 'DEC', description: '', custom_fields: [], sort_order: 1, created_at: ts },
      { id: 10, department_id: 4, name: 'الميزانيات السنوية', code: 'BUD', description: '', custom_fields: [], sort_order: 0, created_at: ts },
      { id: 11, department_id: 4, name: 'حوالات الدفع', code: 'PAY', description: '', custom_fields: [{ key: 'amount', label: 'المبلغ (دج)', type: 'text' }], sort_order: 1, created_at: ts },
      { id: 12, department_id: 5, name: 'الصفقات والعقود', code: 'CTR', description: '', custom_fields: [{ key: 'contractor', label: 'المقاول / الممون', type: 'text' }], sort_order: 0, created_at: ts },
      { id: 13, department_id: 5, name: 'دفاتر الشروط', code: 'CDC', description: '', custom_fields: [], sort_order: 1, created_at: ts },
      { id: 14, department_id: 6, name: 'مداولات المجلس', code: 'DEL', description: '', custom_fields: [{ key: 'session', label: 'الدورة', type: 'text' }], sort_order: 0, created_at: ts },
      { id: 15, department_id: 6, name: 'القرارات البلدية', code: 'ARR', description: '', custom_fields: [], sort_order: 1, created_at: ts }
    ],
    shelves: [
      { id: 1, code: 'A1-01', room: 'القاعة 1', cabinet: 'خزانة A', shelf_level: 'الرف 1', capacity: 12, department_id: 1, notes: 'قريبة من المدخل — مخصصة للحالة المدنية', created_at: ts },
      { id: 2, code: 'A1-02', room: 'القاعة 1', cabinet: 'خزانة A', shelf_level: 'الرف 2', capacity: 12, department_id: 1, notes: 'سجلات قديمة محمية من الرطوبة', created_at: ts },
      { id: 3, code: 'B1-01', room: 'القاعة 1', cabinet: 'خزانة B', shelf_level: 'الرف 1', capacity: 10, department_id: 2, notes: 'علب كبيرة الحجم لمخططات التعمير', created_at: ts },
      { id: 4, code: 'C2-01', room: 'القاعة 2', cabinet: 'خزانة C', shelf_level: 'الرف 1', capacity: 14, department_id: 3, notes: 'ملفات الموظفين الدائمين', created_at: ts },
      { id: 5, code: 'D2-01', room: 'القاعة 2', cabinet: 'خزانة D', shelf_level: 'الرف 1', capacity: 12, department_id: 4, notes: 'الوثائق المالية والمحاسبية', created_at: ts },
      { id: 6, code: 'E2-01', room: 'القاعة 2', cabinet: 'خزانة E', shelf_level: 'الرف 1', capacity: 12, department_id: 5, notes: 'ملفات الصفقات العمومية', created_at: ts },
      { id: 7, code: 'F1-01', room: 'القاعة 1', cabinet: 'خزانة F', shelf_level: 'الرف 1', capacity: 12, department_id: 6, notes: 'سجلات المداولات والقرارات', created_at: ts }
    ],
    boxes: [
      { id: 1, box_code: 'CIV-B01', department_id: 1, tab_id: 1, shelf_id: 1, label: 'عقود الميلاد 2022 - 2023', year_from: 2022, year_to: 2023, capacity: 80, status: 'full', notes: '', created_at: ts },
      { id: 2, box_code: 'CIV-B02', department_id: 1, tab_id: 2, shelf_id: 1, label: 'عقود الزواج 2023 - 2024', year_from: 2023, year_to: 2024, capacity: 60, status: 'open', notes: '', created_at: ts },
      { id: 3, box_code: 'URB-B01', department_id: 2, tab_id: 5, shelf_id: 3, label: 'رخص البناء 2024 (السداسي الأول)', year_from: 2024, year_to: 2024, capacity: 40, status: 'open', notes: '', created_at: ts },
      { id: 4, box_code: 'HR-B01', department_id: 3, tab_id: 8, shelf_id: 4, label: 'ملفات الموظفين (أ - ج)', year_from: 2015, year_to: 2025, capacity: 50, status: 'open', notes: '', created_at: ts },
      { id: 5, box_code: 'FIN-B01', department_id: 4, tab_id: 10, shelf_id: 5, label: 'الميزانيات البلدية 2020 - 2024', year_from: 2020, year_to: 2024, capacity: 30, status: 'open', notes: '', created_at: ts },
      { id: 6, box_code: 'PRC-B01', department_id: 5, tab_id: 12, shelf_id: 6, label: 'صفقات التجهيز 2024', year_from: 2024, year_to: 2024, capacity: 35, status: 'open', notes: '', created_at: ts },
      { id: 7, box_code: 'SEC-B01', department_id: 6, tab_id: 14, shelf_id: 7, label: 'مداولات المجلس 2024', year_from: 2024, year_to: 2024, capacity: 50, status: 'open', notes: '', created_at: ts }
    ],
    files: [
      { id: 1, file_number: 'CIV-2023-0104', department_id: 1, tab_id: 1, box_id: 1, title: 'ملف تسجيل عقد ميلاد رقم 104', concerned_party: 'عائلة بن علي', file_date: '2023-04-12', year: 2023, status: 'archived', retention_years: 30, borrowed_by: '', keywords: 'ميلاد، تسجيل، 2023', custom_values: { act_no: '104/2023' }, notes: '', created_at: ts, updated_at: ts },
      { id: 2, file_number: 'CIV-2024-0021', department_id: 1, tab_id: 2, box_id: 2, title: 'ملف عقد زواج — السجل رقم 21', concerned_party: 'بوزيد / منصوري', file_date: '2024-02-18', year: 2024, status: 'archived', retention_years: 30, borrowed_by: '', keywords: 'زواج، حالة مدنية', custom_values: { act_no: '21/2024' }, notes: '', created_at: ts, updated_at: ts },
      { id: 3, file_number: 'URB-2024-0008', department_id: 2, tab_id: 5, box_id: 3, title: 'رخصة بناء سكن فردي (طابقين)', concerned_party: 'أحمد قادري', file_date: '2024-03-05', year: 2024, status: 'active', retention_years: 20, borrowed_by: '', keywords: 'رخصة بناء، حي النصر', custom_values: { permit_no: 'PC-08/2024', district: 'حي النصر' }, notes: '', created_at: ts, updated_at: ts },
      { id: 4, file_number: 'URB-2024-0014', department_id: 2, tab_id: 5, box_id: 3, title: 'رخصة توسيع محل تجاري', concerned_party: 'سعيد بلقاسم', file_date: '2024-05-20', year: 2024, status: 'borrowed', retention_years: 20, borrowed_by: 'مصلحة التعمير (المراقب التقني)', keywords: 'تجاري، توسيع', custom_values: { permit_no: 'PC-14/2024', district: 'وسط المدينة' }, notes: '', created_at: ts, updated_at: ts },
      { id: 5, file_number: 'HR-2024-0003', department_id: 3, tab_id: 8, box_id: 4, title: 'الملف الإداري للموظف — متصرف إداري', concerned_party: 'جمال بن عمر', file_date: '2024-01-10', year: 2024, status: 'active', retention_years: 50, borrowed_by: '', keywords: 'موظف، ملف إداري', custom_values: { matricule: '1984-205' }, notes: '', created_at: ts, updated_at: ts },
      { id: 6, file_number: 'FIN-2024-0001', department_id: 4, tab_id: 10, box_id: 5, title: 'الميزانية الأولية للبلدية لسنة 2024', concerned_party: 'المجلس الشعبي البلدي', file_date: '2024-01-25', year: 2024, status: 'archived', retention_years: 15, borrowed_by: '', keywords: 'ميزانية، 2024، أولية', custom_values: {}, notes: '', created_at: ts, updated_at: ts },
      { id: 7, file_number: 'PRC-2024-0005', department_id: 5, tab_id: 12, box_id: 6, title: 'صفقة تهيئة وتزفيت الطريق البلدي رقم 3', concerned_party: 'مؤسسة الأشغال العمومية', file_date: '2024-06-09', year: 2024, status: 'archived', retention_years: 15, borrowed_by: '', keywords: 'صفقة، طريق، تهيئة', custom_values: { contractor: 'EURL الأشغال الحديثة' }, notes: '', created_at: ts, updated_at: ts },
      { id: 8, file_number: 'SEC-2024-0012', department_id: 6, tab_id: 14, box_id: 7, title: 'مداولة المصادقة على الحساب الإداري 2023', concerned_party: 'المجلس الشعبي البلدي', file_date: '2024-04-30', year: 2024, status: 'archived', retention_years: 30, borrowed_by: '', keywords: 'مداولة، حساب إداري', custom_values: { session: 'الدورة العادية الثانية' }, notes: '', created_at: ts, updated_at: ts }
    ]
  };
}

function hydrateBrowserState(raw) {
  const deptMap = Object.fromEntries(raw.departments.map((d) => [d.id, d]));
  const tabMap = Object.fromEntries(raw.tabs.map((t) => [t.id, t]));
  const shelfMap = Object.fromEntries(raw.shelves.map((s) => [s.id, s]));
  const boxMap = Object.fromEntries(raw.boxes.map((b) => [b.id, b]));

  const departments = [...raw.departments]
    .sort((a, b) => (a.sort_order - b.sort_order) || (a.id - b.id))
    .map((d) => ({
      ...d,
      tab_count: raw.tabs.filter((t) => t.department_id === d.id).length,
      box_count: raw.boxes.filter((b) => b.department_id === d.id).length,
      file_count: raw.files.filter((f) => f.department_id === d.id).length
    }));

  const tabs = [...raw.tabs]
    .sort((a, b) => (a.department_id - b.department_id) || (a.sort_order - b.sort_order) || (a.id - b.id))
    .map((t) => ({
      ...t,
      file_count: raw.files.filter((f) => f.tab_id === t.id).length,
      box_count: raw.boxes.filter((b) => b.tab_id === t.id).length
    }));

  const shelves = raw.shelves.map((s) => {
    const shelfBoxes = raw.boxes.filter((b) => b.shelf_id === s.id);
    const boxIds = new Set(shelfBoxes.map((b) => b.id));
    return {
      ...s,
      department_name: deptMap[s.department_id]?.name || '',
      department_code: deptMap[s.department_id]?.code || '',
      box_count: shelfBoxes.length,
      file_count: raw.files.filter((f) => boxIds.has(f.box_id)).length
    };
  });

  const boxes = raw.boxes.map((b) => ({
    ...b,
    department_name: deptMap[b.department_id]?.name || '',
    department_code: deptMap[b.department_id]?.code || '',
    department_color: deptMap[b.department_id]?.color || '#0f5c4d',
    tab_name: tabMap[b.tab_id]?.name || '',
    shelf_code: shelfMap[b.shelf_id]?.code || '',
    shelf_room: shelfMap[b.shelf_id]?.room || '',
    shelf_cabinet: shelfMap[b.shelf_id]?.cabinet || '',
    shelf_level: shelfMap[b.shelf_id]?.shelf_level || '',
    file_count: raw.files.filter((f) => f.box_id === b.id).length
  }));

  const files = [...raw.files]
    .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)) || (b.id - a.id))
    .map((f) => {
      const box = boxMap[f.box_id];
      const shelf = box ? shelfMap[box.shelf_id] : null;
      return {
        ...f,
        department_name: deptMap[f.department_id]?.name || '',
        department_code: deptMap[f.department_id]?.code || '',
        department_color: deptMap[f.department_id]?.color || '#0f5c4d',
        tab_name: tabMap[f.tab_id]?.name || '',
        box_code: box?.box_code || '',
        box_label: box?.label || '',
        shelf_code: shelf?.code || '',
        shelf_room: shelf?.room || '',
        shelf_cabinet: shelf?.cabinet || '',
        shelf_level: shelf?.shelf_level || ''
      };
    });

  return {
    settings: raw.settings,
    departments,
    tabs,
    shelves,
    boxes,
    files,
    dbInfo: {
      path: 'تخزين المتصفح المحلي (نسخة المعاينة)',
      sizeBytes: new Blob([JSON.stringify(raw)]).size,
      lastSavedAt: new Date().toISOString()
    }
  };
}

function loadRaw() {
  try {
    const str = localStorage.getItem(STORAGE_KEY);
    if (str) return JSON.parse(str);
  } catch {
    // ignore
  }
  const initial = createInitialBrowserState();
  saveRaw(initial);
  return initial;
}

function saveRaw(raw) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(raw));
}

function nextId(arr) {
  return arr.reduce((m, item) => Math.max(m, Number(item.id) || 0), 0) + 1;
}

async function unwrap(promise) {
  const res = await promise;
  if (!res || res.ok === false) {
    throw new Error(res?.error || 'حدث خطأ أثناء تنفيذ العملية');
  }
  return res.data;
}

export const isDesktop = Boolean(typeof window !== 'undefined' && window.archiveAPI?.isDesktop);

export const api = {
  async bootstrap() {
    if (isDesktop) return unwrap(window.archiveAPI.bootstrap());
    return hydrateBrowserState(loadRaw());
  },

  async saveSettings(payload) {
    if (isDesktop) return unwrap(window.archiveAPI.saveSettings(payload));
    const raw = loadRaw();
    raw.settings = { ...raw.settings, ...payload };
    saveRaw(raw);
    return hydrateBrowserState(raw);
  },

  async createDepartment(data) {
    if (isDesktop) return unwrap(window.archiveAPI.createDepartment(data));
    const raw = loadRaw();
    const id = nextId(raw.departments);
    raw.departments.push({
      id,
      name: data.name.trim(),
      code: (data.code || 'DEP').trim().toUpperCase(),
      description: data.description || '',
      officer: data.officer || '',
      color: data.color || '#0f5c4d',
      icon: data.icon || 'building',
      sort_order: raw.departments.length,
      created_at: new Date().toISOString()
    });
    if (data.createDefaultTab !== false) {
      raw.tabs.push({
        id: nextId(raw.tabs),
        department_id: id,
        name: data.defaultTabName || 'ملفات عامة',
        code: 'GEN',
        description: '',
        custom_fields: [],
        sort_order: 0,
        created_at: new Date().toISOString()
      });
    }
    saveRaw(raw);
    return { id, state: hydrateBrowserState(raw) };
  },

  async updateDepartment(id, data) {
    if (isDesktop) return unwrap(window.archiveAPI.updateDepartment(id, data));
    const raw = loadRaw();
    raw.departments = raw.departments.map((d) =>
      d.id === id ? { ...d, ...data, code: (data.code || d.code).toUpperCase() } : d
    );
    saveRaw(raw);
    return hydrateBrowserState(raw);
  },

  async deleteDepartment(id) {
    if (isDesktop) return unwrap(window.archiveAPI.deleteDepartment(id));
    const raw = loadRaw();
    raw.departments = raw.departments.filter((d) => d.id !== id);
    raw.tabs = raw.tabs.filter((t) => t.department_id !== id);
    raw.boxes = raw.boxes.filter((b) => b.department_id !== id);
    raw.files = raw.files.filter((f) => f.department_id !== id);
    saveRaw(raw);
    return hydrateBrowserState(raw);
  },

  async createTab(data) {
    if (isDesktop) return unwrap(window.archiveAPI.createTab(data));
    const raw = loadRaw();
    const id = nextId(raw.tabs);
    const deptTabs = raw.tabs.filter((t) => t.department_id === Number(data.department_id));
    raw.tabs.push({
      id,
      department_id: Number(data.department_id),
      name: data.name.trim(),
      code: (data.code || '').trim().toUpperCase(),
      description: data.description || '',
      custom_fields: data.custom_fields || [],
      sort_order: deptTabs.length,
      created_at: new Date().toISOString()
    });
    saveRaw(raw);
    return { id, state: hydrateBrowserState(raw) };
  },

  async updateTab(id, data) {
    if (isDesktop) return unwrap(window.archiveAPI.updateTab(id, data));
    const raw = loadRaw();
    raw.tabs = raw.tabs.map((t) =>
      t.id === id ? { ...t, ...data, code: (data.code || '').toUpperCase() } : t
    );
    saveRaw(raw);
    return hydrateBrowserState(raw);
  },

  async deleteTab(id) {
    if (isDesktop) return unwrap(window.archiveAPI.deleteTab(id));
    const raw = loadRaw();
    raw.tabs = raw.tabs.filter((t) => t.id !== id);
    raw.files = raw.files.map((f) => (f.tab_id === id ? { ...f, tab_id: null } : f));
    raw.boxes = raw.boxes.map((b) => (b.tab_id === id ? { ...b, tab_id: null } : b));
    saveRaw(raw);
    return hydrateBrowserState(raw);
  },

  async reorderTabs(departmentId, orderedIds) {
    if (isDesktop) return unwrap(window.archiveAPI.reorderTabs(departmentId, orderedIds));
    const raw = loadRaw();
    const mapOrder = Object.fromEntries(orderedIds.map((id, i) => [id, i]));
    raw.tabs = raw.tabs.map((t) =>
      t.department_id === Number(departmentId) && mapOrder[t.id] !== undefined
        ? { ...t, sort_order: mapOrder[t.id] }
        : t
    );
    saveRaw(raw);
    return hydrateBrowserState(raw);
  },

  async createShelf(data) {
    if (isDesktop) return unwrap(window.archiveAPI.createShelf(data));
    const raw = loadRaw();
    const id = nextId(raw.shelves);
    raw.shelves.push({
      id,
      code: data.code.trim().toUpperCase(),
      room: data.room || 'القاعة الرئيسية',
      cabinet: data.cabinet || '',
      shelf_level: data.shelf_level || '',
      capacity: Number(data.capacity) || 12,
      department_id: data.department_id ? Number(data.department_id) : null,
      notes: data.notes || '',
      created_at: new Date().toISOString()
    });
    saveRaw(raw);
    return { id, state: hydrateBrowserState(raw) };
  },

  async updateShelf(id, data) {
    if (isDesktop) return unwrap(window.archiveAPI.updateShelf(id, data));
    const raw = loadRaw();
    raw.shelves = raw.shelves.map((s) =>
      s.id === id
        ? { ...s, ...data, code: data.code.trim().toUpperCase(), capacity: Number(data.capacity) || 12, department_id: data.department_id ? Number(data.department_id) : null }
        : s
    );
    saveRaw(raw);
    return hydrateBrowserState(raw);
  },

  async deleteShelf(id) {
    if (isDesktop) return unwrap(window.archiveAPI.deleteShelf(id));
    const raw = loadRaw();
    raw.shelves = raw.shelves.filter((s) => s.id !== id);
    raw.boxes = raw.boxes.map((b) => (b.shelf_id === id ? { ...b, shelf_id: null } : b));
    saveRaw(raw);
    return hydrateBrowserState(raw);
  },

  async createBox(data) {
    if (isDesktop) return unwrap(window.archiveAPI.createBox(data));
    const raw = loadRaw();
    const id = nextId(raw.boxes);
    raw.boxes.push({
      id,
      box_code: data.box_code.trim().toUpperCase(),
      department_id: Number(data.department_id),
      tab_id: data.tab_id ? Number(data.tab_id) : null,
      shelf_id: data.shelf_id ? Number(data.shelf_id) : null,
      label: data.label || data.box_code,
      year_from: data.year_from ? Number(data.year_from) : null,
      year_to: data.year_to ? Number(data.year_to) : null,
      capacity: Number(data.capacity) || 50,
      status: data.status || 'open',
      notes: data.notes || '',
      created_at: new Date().toISOString()
    });
    saveRaw(raw);
    return { id, state: hydrateBrowserState(raw) };
  },

  async updateBox(id, data) {
    if (isDesktop) return unwrap(window.archiveAPI.updateBox(id, data));
    const raw = loadRaw();
    raw.boxes = raw.boxes.map((b) =>
      b.id === id
        ? {
            ...b,
            ...data,
            box_code: data.box_code.trim().toUpperCase(),
            department_id: Number(data.department_id),
            tab_id: data.tab_id ? Number(data.tab_id) : null,
            shelf_id: data.shelf_id ? Number(data.shelf_id) : null,
            year_from: data.year_from ? Number(data.year_from) : null,
            year_to: data.year_to ? Number(data.year_to) : null,
            capacity: Number(data.capacity) || 50
          }
        : b
    );
    saveRaw(raw);
    return hydrateBrowserState(raw);
  },

  async deleteBox(id) {
    if (isDesktop) return unwrap(window.archiveAPI.deleteBox(id));
    const raw = loadRaw();
    raw.boxes = raw.boxes.filter((b) => b.id !== id);
    raw.files = raw.files.map((f) => (f.box_id === id ? { ...f, box_id: null } : f));
    saveRaw(raw);
    return hydrateBrowserState(raw);
  },

  async createFile(data) {
    if (isDesktop) return unwrap(window.archiveAPI.createFile(data));
    const raw = loadRaw();
    const id = nextId(raw.files);
    const ts = new Date().toISOString();
    raw.files.push({
      id,
      file_number: data.file_number.trim(),
      department_id: Number(data.department_id),
      tab_id: data.tab_id ? Number(data.tab_id) : null,
      box_id: data.box_id ? Number(data.box_id) : null,
      title: data.title.trim(),
      concerned_party: data.concerned_party || '',
      file_date: data.file_date || '',
      year: data.year ? Number(data.year) : (data.file_date ? Number(data.file_date.slice(0, 4)) : null),
      status: data.status || 'archived',
      retention_years: Number(data.retention_years) || 10,
      borrowed_by: data.borrowed_by || '',
      keywords: data.keywords || '',
      custom_values: data.custom_values || {},
      notes: data.notes || '',
      created_at: ts,
      updated_at: ts
    });
    saveRaw(raw);
    return { id, state: hydrateBrowserState(raw) };
  },

  async updateFile(id, data) {
    if (isDesktop) return unwrap(window.archiveAPI.updateFile(id, data));
    const raw = loadRaw();
    raw.files = raw.files.map((f) =>
      f.id === id
        ? {
            ...f,
            ...data,
            department_id: Number(data.department_id),
            tab_id: data.tab_id ? Number(data.tab_id) : null,
            box_id: data.box_id ? Number(data.box_id) : null,
            year: data.year ? Number(data.year) : (data.file_date ? Number(data.file_date.slice(0, 4)) : null),
            updated_at: new Date().toISOString()
          }
        : f
    );
    saveRaw(raw);
    return hydrateBrowserState(raw);
  },

  async deleteFile(id) {
    if (isDesktop) return unwrap(window.archiveAPI.deleteFile(id));
    const raw = loadRaw();
    raw.files = raw.files.filter((f) => f.id !== id);
    saveRaw(raw);
    return hydrateBrowserState(raw);
  },

  async bulkImportFiles(payload) {
    if (isDesktop) return unwrap(window.archiveAPI.bulkImportFiles(payload));
    const raw = loadRaw();
    const deptId = Number(payload?.department_id);
    const dept = raw.departments.find((d) => d.id === deptId);
    if (!dept) throw new Error('المصلحة المختارة غير موجودة');
    const opts = payload?.options || {};
    const rows = Array.isArray(payload?.rows) ? payload.rows : [];
    const summary = { imported: 0, skipped: 0, createdTabs: 0, createdShelves: 0, createdBoxes: 0 };
    const ts = new Date().toISOString();
    const deptCode = (dept.code || 'ARC').toUpperCase();
    const existingNums = new Set(raw.files.filter((f) => f.department_id === deptId).map((f) => String(f.file_number).toLowerCase()));
    const boxCap = Math.max(1, Number(opts.box_capacity) || 50);

    for (const row of rows) {
      const title = String(row.title || '').trim();
      if (!title) { summary.skipped += 1; continue; }
      const year = Number(row.year) || new Date().getFullYear();
      let fileNumber = String(row.file_number || '').trim();
      if (!fileNumber) {
        fileNumber = `${deptCode}-${year}-${String(raw.files.length + 1).padStart(4, '0')}`;
      } else if (opts.skip_duplicates !== false && existingNums.has(fileNumber.toLowerCase())) {
        summary.skipped += 1;
        continue;
      }
      existingNums.add(fileNumber.toLowerCase());

      let tabId = opts.default_tab_id ? Number(opts.default_tab_id) : null;
      const tabName = String(row.tab_name || '').trim();
      if (tabName) {
        let t = raw.tabs.find((x) => x.department_id === deptId && x.name.toLowerCase() === tabName.toLowerCase());
        if (!t && opts.auto_create_tabs !== false) {
          t = { id: nextId(raw.tabs), department_id: deptId, name: tabName, code: '', description: '', custom_fields: [], sort_order: raw.tabs.length, created_at: ts };
          raw.tabs.push(t);
          summary.createdTabs += 1;
        }
        if (t) tabId = t.id;
      }

      let shelfId = null;
      const shelfCode = String(row.shelf_code || '').trim().toUpperCase();
      if (shelfCode) {
        let s = raw.shelves.find((x) => x.code.toUpperCase() === shelfCode);
        if (!s && opts.auto_create_shelves !== false) {
          s = { id: nextId(raw.shelves), code: shelfCode, room: opts.default_room || 'القاعة الرئيسية', cabinet: '', shelf_level: '', capacity: 12, department_id: deptId, notes: '', created_at: ts };
          raw.shelves.push(s);
          summary.createdShelves += 1;
        }
        if (s) shelfId = s.id;
      }

      let boxId = null;
      const rawBox = String(row.box_code || '').trim().replace(/\s+/g, '-').toUpperCase();
      if (rawBox) {
        const boxCode = opts.prefix_box_with_dept !== false && !rawBox.startsWith(`${deptCode}-`)
          ? (/^\d+$/.test(rawBox) ? `${deptCode}-B${rawBox.padStart(2, '0')}` : `${deptCode}-${rawBox}`)
          : rawBox;
        let b = raw.boxes.find((x) => x.box_code.toUpperCase() === boxCode);
        if (!b && opts.auto_create_boxes !== false) {
          b = { id: nextId(raw.boxes), box_code: boxCode, department_id: deptId, tab_id: tabId, shelf_id: shelfId, label: tabName ? `${tabName} (${year})` : boxCode, year_from: year, year_to: year, capacity: boxCap, status: 'open', notes: '', created_at: ts };
          raw.boxes.push(b);
          summary.createdBoxes += 1;
        }
        if (b) boxId = b.id;
      }

      raw.files.push({
        id: nextId(raw.files),
        file_number: fileNumber,
        department_id: deptId,
        tab_id: tabId,
        box_id: boxId,
        title,
        concerned_party: String(row.concerned_party || '').trim(),
        file_date: String(row.file_date || '').trim(),
        year,
        status: 'archived',
        retention_years: 10,
        borrowed_by: '',
        keywords: String(row.keywords || '').trim(),
        custom_values: {},
        notes: String(row.notes || '').trim(),
        created_at: ts,
        updated_at: ts
      });
      summary.imported += 1;
    }

    saveRaw(raw);
    return { summary, state: hydrateBrowserState(raw) };
  },

  async backupDatabase() {
    if (isDesktop) return unwrap(window.archiveAPI.backupDatabase());
    const raw = loadRaw();
    const blob = new Blob([JSON.stringify(raw, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `baladiya-archive-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    return { destPath: a.download, lastBackupAt: new Date().toISOString(), state: hydrateBrowserState(raw) };
  },

  async restoreDatabase() {
    if (isDesktop) return unwrap(window.archiveAPI.restoreDatabase());
    return { canceled: true };
  },

  async revealDatabaseFolder() {
    if (isDesktop) return unwrap(window.archiveAPI.revealDatabaseFolder());
    return { path: 'localStorage' };
  },

  async exportCsv(filename, csvContent) {
    if (isDesktop) return unwrap(window.archiveAPI.exportCsv(filename, csvContent));
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return { filePath: filename };
  },

  async printPage() {
    if (isDesktop) return unwrap(window.archiveAPI.printPage());
    window.print();
    return true;
  }
};
