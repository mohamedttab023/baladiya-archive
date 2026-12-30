const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

function nowIso() {
  return new Date().toISOString();
}

function resolveWasmPath() {
  const candidates = [
    path.join(process.resourcesPath || '', 'sql-wasm.wasm'),
    path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm').replace('app.asar', 'app.asar.unpacked')
  ];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return undefined;
}

class ArchiveDatabase {
  constructor(dbFilePath) {
    this.dbFilePath = dbFilePath;
    this.db = null;
    this.SQL = null;
    this.lastSavedAt = null;
  }

  async init() {
    const dir = path.dirname(this.dbFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const wasmPath = resolveWasmPath();
    this.SQL = await initSqlJs(wasmPath ? { locateFile: () => wasmPath } : undefined);

    if (fs.existsSync(this.dbFilePath)) {
      const buffer = fs.readFileSync(this.dbFilePath);
      this.db = new this.SQL.Database(buffer);
      this.lastSavedAt = fs.statSync(this.dbFilePath).mtime.toISOString();
    } else {
      this.db = new this.SQL.Database();
    }

    this.db.run('PRAGMA foreign_keys = ON;');
    this.createSchema();
    this.seedIfEmpty();
    this.persist();
    return this.getDbInfo();
  }

  createSchema() {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS departments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        code TEXT NOT NULL,
        description TEXT DEFAULT '',
        officer TEXT DEFAULT '',
        color TEXT DEFAULT '#0f5c4d',
        icon TEXT DEFAULT 'building',
        sort_order INTEGER DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tabs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        department_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        code TEXT DEFAULT '',
        description TEXT DEFAULT '',
        custom_fields_json TEXT DEFAULT '[]',
        sort_order INTEGER DEFAULT 0,
        created_at TEXT NOT NULL,
        FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS shelves (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT NOT NULL UNIQUE,
        room TEXT DEFAULT 'القاعة الرئيسية',
        cabinet TEXT DEFAULT '',
        shelf_level TEXT DEFAULT '',
        capacity INTEGER DEFAULT 12,
        department_id INTEGER NULL,
        notes TEXT DEFAULT '',
        created_at TEXT NOT NULL,
        FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS boxes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        box_code TEXT NOT NULL UNIQUE,
        department_id INTEGER NOT NULL,
        tab_id INTEGER NULL,
        shelf_id INTEGER NULL,
        label TEXT NOT NULL,
        year_from INTEGER NULL,
        year_to INTEGER NULL,
        capacity INTEGER DEFAULT 50,
        status TEXT DEFAULT 'open',
        notes TEXT DEFAULT '',
        created_at TEXT NOT NULL,
        FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE,
        FOREIGN KEY (tab_id) REFERENCES tabs(id) ON DELETE SET NULL,
        FOREIGN KEY (shelf_id) REFERENCES shelves(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS files (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        file_number TEXT NOT NULL,
        department_id INTEGER NOT NULL,
        tab_id INTEGER NULL,
        box_id INTEGER NULL,
        title TEXT NOT NULL,
        concerned_party TEXT DEFAULT '',
        file_date TEXT DEFAULT '',
        year INTEGER NULL,
        status TEXT DEFAULT 'archived',
        retention_years INTEGER DEFAULT 10,
        borrowed_by TEXT DEFAULT '',
        keywords TEXT DEFAULT '',
        custom_values_json TEXT DEFAULT '{}',
        notes TEXT DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE,
        FOREIGN KEY (tab_id) REFERENCES tabs(id) ON DELETE SET NULL,
        FOREIGN KEY (box_id) REFERENCES boxes(id) ON DELETE SET NULL
      );

      CREATE INDEX IF NOT EXISTS idx_tabs_dept ON tabs(department_id);
      CREATE INDEX IF NOT EXISTS idx_boxes_dept ON boxes(department_id);
      CREATE INDEX IF NOT EXISTS idx_boxes_shelf ON boxes(shelf_id);
      CREATE INDEX IF NOT EXISTS idx_files_dept ON files(department_id);
      CREATE INDEX IF NOT EXISTS idx_files_tab ON files(tab_id);
      CREATE INDEX IF NOT EXISTS idx_files_box ON files(box_id);
      CREATE INDEX IF NOT EXISTS idx_files_number ON files(file_number);
    `);
  }

  seedIfEmpty() {
    const countRes = this.queryOne('SELECT COUNT(*) AS count FROM departments');
    if (countRes && countRes.count > 0) return;

    const ts = nowIso();
    const defaultSettings = {
      municipality_name: 'بلدية نموذجية',
      wilaya: 'الجزائر',
      archive_director: 'رئيس مصلحة الأرشيف',
      theme: 'light',
      last_backup_at: ''
    };
    for (const [key, value] of Object.entries(defaultSettings)) {
      this.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, String(value)]);
    }

    const depts = [
      {
        name: 'مصلحة الحالة المدنية',
        code: 'CIV',
        description: 'أرشيف عقود الميلاد، الزواج، الوفاة، والدفاتر العائلية',
        officer: 'مسؤول الحالة المدنية',
        color: '#0f5c4d',
        icon: 'users',
        tabs: [
          { name: 'عقود الميلاد', code: 'NAIS', custom_fields: [{ key: 'act_no', label: 'رقم العقد', type: 'text' }] },
          { name: 'عقود الزواج', code: 'MAR', custom_fields: [{ key: 'act_no', label: 'رقم العقد', type: 'text' }] },
          { name: 'عقود الوفاة', code: 'DEC', custom_fields: [{ key: 'act_no', label: 'رقم العقد', type: 'text' }] },
          { name: 'الدفاتر العائلية', code: 'FAM', custom_fields: [] }
        ]
      },
      {
        name: 'مصلحة التعمير والبناء',
        code: 'URB',
        description: 'ملفات رخص البناء، الهدم، المطابقة، والتجزئة',
        officer: 'مهندس التعمير',
        color: '#1d4f91',
        icon: 'building',
        tabs: [
          { name: 'رخص البناء', code: 'PC', custom_fields: [{ key: 'permit_no', label: 'رقم الرخصة', type: 'text' }, { key: 'district', label: 'الحي / الموقع', type: 'text' }] },
          { name: 'شهادات المطابقة', code: 'CC', custom_fields: [{ key: 'district', label: 'الحي / الموقع', type: 'text' }] },
          { name: 'رخص الهدم', code: 'PD', custom_fields: [] }
        ]
      },
      {
        name: 'مصلحة الموارد البشرية',
        code: 'HR',
        description: 'الملفات الإدارية للموظفين، القرارات، والتوظيف',
        officer: 'رئيس مكتب المستخدمين',
        color: '#7a4f1f',
        icon: 'briefcase',
        tabs: [
          { name: 'الملفات الإدارية للموظفين', code: 'EMP', custom_fields: [{ key: 'matricule', label: 'رقم التسجيل', type: 'text' }] },
          { name: 'قرارات التوظيف والترقية', code: 'DEC', custom_fields: [] },
          { name: 'ملفات التقاعد', code: 'RET', custom_fields: [] }
        ]
      },
      {
        name: 'مصلحة المالية والمحاسبة',
        code: 'FIN',
        description: 'الميزانية البلدية، الحوالات، والفواتير السنوية',
        officer: 'رئيس مصلحة المالية',
        color: '#5b3f8c',
        icon: 'wallet',
        tabs: [
          { name: 'الميزانيات السنوية', code: 'BUD', custom_fields: [] },
          { name: 'حوالات الدفع', code: 'PAY', custom_fields: [{ key: 'amount', label: 'المبلغ (دج)', type: 'text' }] },
          { name: 'سجلات الجرد', code: 'INV', custom_fields: [] }
        ]
      },
      {
        name: 'مصلحة الصفقات العمومية',
        code: 'PRC',
        description: 'دفاتر الشروط، العقود، ومحاضر لجنة الصفقات',
        officer: 'مكتب الصفقات',
        color: '#8f303d',
        icon: 'file-signature',
        tabs: [
          { name: 'دفاتر الشروط', code: 'CDC', custom_fields: [] },
          { name: 'الصفقات والعقود', code: 'CTR', custom_fields: [{ key: 'contractor', label: 'المقاول / الممون', type: 'text' }] },
          { name: 'محاضر التقييم', code: 'PV', custom_fields: [] }
        ]
      },
      {
        name: 'الأمانة العامة والمداولات',
        code: 'SEC',
        description: 'محاضر مداولات المجلس الشعبي البلدي، المراسلات، والقرارات',
        officer: 'الأمين العام للبلدية',
        color: '#2e5d6b',
        icon: 'landmark',
        tabs: [
          { name: 'مداولات المجلس', code: 'DEL', custom_fields: [{ key: 'session', label: 'الدورة', type: 'text' }] },
          { name: 'القرارات البلدية', code: 'ARR', custom_fields: [] },
          { name: 'البريد الصادر والوارد', code: 'COR', custom_fields: [] }
        ]
      }
    ];

    const deptIds = {};
    const tabIds = {};

    depts.forEach((d, idx) => {
      this.run(
        `INSERT INTO departments (name, code, description, officer, color, icon, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [d.name, d.code, d.description, d.officer, d.color, d.icon, idx, ts]
      );
      const deptId = this.lastInsertId();
      deptIds[d.code] = deptId;

      d.tabs.forEach((t, tIdx) => {
        this.run(
          `INSERT INTO tabs (department_id, name, code, description, custom_fields_json, sort_order, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [deptId, t.name, t.code, '', JSON.stringify(t.custom_fields || []), tIdx, ts]
        );
        tabIds[`${d.code}:${t.code}`] = this.lastInsertId();
      });
    });

    const shelves = [
      { code: 'A1-01', room: 'القاعة 1', cabinet: 'خزانة A', shelf_level: 'الرف 1', capacity: 12, dept: 'CIV', notes: 'قريبة من المدخل — مخصصة للحالة المدنية' },
      { code: 'A1-02', room: 'القاعة 1', cabinet: 'خزانة A', shelf_level: 'الرف 2', capacity: 12, dept: 'CIV', notes: 'سجلات قديمة محمية من الرطوبة' },
      { code: 'B1-01', room: 'القاعة 1', cabinet: 'خزانة B', shelf_level: 'الرف 1', capacity: 10, dept: 'URB', notes: 'علب كبيرة الحجم لمخططات التعمير' },
      { code: 'C2-01', room: 'القاعة 2', cabinet: 'خزانة C', shelf_level: 'الرف 1', capacity: 14, dept: 'HR', notes: 'ملفات الموظفين الدائمين' },
      { code: 'D2-01', room: 'القاعة 2', cabinet: 'خزانة D', shelf_level: 'الرف 1', capacity: 12, dept: 'FIN', notes: 'الوثائق المالية والمحاسبية' },
      { code: 'E2-01', room: 'القاعة 2', cabinet: 'خزانة E', shelf_level: 'الرف 1', capacity: 12, dept: 'PRC', notes: 'ملفات الصفقات العمومية' },
      { code: 'F1-01', room: 'القاعة 1', cabinet: 'خزانة F', shelf_level: 'الرف 1', capacity: 12, dept: 'SEC', notes: 'سجلات المداولات والقرارات' }
    ];

    const shelfIds = {};
    shelves.forEach((s) => {
      this.run(
        `INSERT INTO shelves (code, room, cabinet, shelf_level, capacity, department_id, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [s.code, s.room, s.cabinet, s.shelf_level, s.capacity, deptIds[s.dept] || null, s.notes, ts]
      );
      shelfIds[s.code] = this.lastInsertId();
    });

    const boxes = [
      { box_code: 'CIV-B01', dept: 'CIV', tab: 'CIV:NAIS', shelf: 'A1-01', label: 'عقود الميلاد 2022 - 2023', y1: 2022, y2: 2023, cap: 80, status: 'full' },
      { box_code: 'CIV-B02', dept: 'CIV', tab: 'CIV:MAR', shelf: 'A1-01', label: 'عقود الزواج 2023 - 2024', y1: 2023, y2: 2024, cap: 60, status: 'open' },
      { box_code: 'URB-B01', dept: 'URB', tab: 'URB:PC', shelf: 'B1-01', label: 'رخص البناء 2024 (السداسي الأول)', y1: 2024, y2: 2024, cap: 40, status: 'open' },
      { box_code: 'HR-B01', dept: 'HR', tab: 'HR:EMP', shelf: 'C2-01', label: 'ملفات الموظفين (أ - ج)', y1: 2015, y2: 2025, cap: 50, status: 'open' },
      { box_code: 'FIN-B01', dept: 'FIN', tab: 'FIN:BUD', shelf: 'D2-01', label: 'الميزانيات البلدية 2020 - 2024', y1: 2020, y2: 2024, cap: 30, status: 'open' },
      { box_code: 'PRC-B01', dept: 'PRC', tab: 'PRC:CTR', shelf: 'E2-01', label: 'صفقات التجهيز 2024', y1: 2024, y2: 2024, cap: 35, status: 'open' },
      { box_code: 'SEC-B01', dept: 'SEC', tab: 'SEC:DEL', shelf: 'F1-01', label: 'مداولات المجلس 2024', y1: 2024, y2: 2024, cap: 50, status: 'open' }
    ];

    const boxIds = {};
    boxes.forEach((b) => {
      this.run(
        `INSERT INTO boxes (box_code, department_id, tab_id, shelf_id, label, year_from, year_to, capacity, status, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?)`,
        [b.box_code, deptIds[b.dept], tabIds[b.tab] || null, shelfIds[b.shelf] || null, b.label, b.y1, b.y2, b.cap, b.status, ts]
      );
      boxIds[b.box_code] = this.lastInsertId();
    });

    const sampleFiles = [
      { num: 'CIV-2023-0104', dept: 'CIV', tab: 'CIV:NAIS', box: 'CIV-B01', title: 'ملف تسجيل عقد ميلاد رقم 104', party: 'عائلة بن علي', date: '2023-04-12', year: 2023, status: 'archived', custom: { act_no: '104/2023' }, keywords: 'ميلاد، تسجيل، 2023' },
      { num: 'CIV-2024-0021', dept: 'CIV', tab: 'CIV:MAR', box: 'CIV-B02', title: 'ملف عقد زواج — السجل رقم 21', party: 'بوزيد / منصوري', date: '2024-02-18', year: 2024, status: 'archived', custom: { act_no: '21/2024' }, keywords: 'زواج، حالة مدنية' },
      { num: 'URB-2024-0008', dept: 'URB', tab: 'URB:PC', box: 'URB-B01', title: 'رخصة بناء سكن فردي (طابقين)', party: 'أحمد قادري', date: '2024-03-05', year: 2024, status: 'active', custom: { permit_no: 'PC-08/2024', district: 'حي النصر' }, keywords: 'رخصة بناء، حي النصر' },
      { num: 'URB-2024-0014', dept: 'URB', tab: 'URB:PC', box: 'URB-B01', title: 'رخصة توسيع محل تجاري', party: 'سعيد بلقاسم', date: '2024-05-20', year: 2024, status: 'borrowed', borrowed_by: 'مصلحة التعمير (المراقب التقني)', custom: { permit_no: 'PC-14/2024', district: 'وسط المدينة' }, keywords: 'تجاري، توسيع' },
      { num: 'HR-2024-0003', dept: 'HR', tab: 'HR:EMP', box: 'HR-B01', title: 'الملف الإداري للموظف — متصرف إداري', party: 'جمال بن عمر', date: '2024-01-10', year: 2024, status: 'active', custom: { matricule: '1984-205' }, keywords: 'موظف، ملف إداري' },
      { num: 'FIN-2024-0001', dept: 'FIN', tab: 'FIN:BUD', box: 'FIN-B01', title: 'الميزانية الأولية للبلدية لسنة 2024', party: 'المجلس الشعبي البلدي', date: '2024-01-25', year: 2024, status: 'archived', custom: {}, keywords: 'ميزانية، 2024، أولية' },
      { num: 'PRC-2024-0005', dept: 'PRC', tab: 'PRC:CTR', box: 'PRC-B01', title: 'صفقة تهيئة وتزفيت الطريق البلدي رقم 3', party: 'مؤسسة الأشغال العمومية (الجنوب)', date: '2024-06-09', year: 2024, status: 'archived', custom: { contractor: 'EURL الأشغال الحديثة' }, keywords: 'صفقة، طريق، تهيئة' },
      { num: 'SEC-2024-0012', dept: 'SEC', tab: 'SEC:DEL', box: 'SEC-B01', title: 'مداولة المصادقة على الحساب الإداري 2023', party: 'المجلس الشعبي البلدي', date: '2024-04-30', year: 2024, status: 'archived', custom: { session: 'الدورة العادية الثانية' }, keywords: 'مداولة، حساب إداري' }
    ];

    sampleFiles.forEach((f) => {
      this.run(
        `INSERT INTO files (
          file_number, department_id, tab_id, box_id, title, concerned_party,
          file_date, year, status, retention_years, borrowed_by, keywords,
          custom_values_json, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 10, ?, ?, ?, '', ?, ?)`,
        [
          f.num,
          deptIds[f.dept],
          tabIds[f.tab] || null,
          boxIds[f.box] || null,
          f.title,
          f.party,
          f.date,
          f.year,
          f.status,
          f.borrowed_by || '',
          f.keywords || '',
          JSON.stringify(f.custom || {}),
          ts,
          ts
        ]
      );
    });
  }

  run(sql, params = []) {
    this.db.run(sql, params);
  }

  lastInsertId() {
    const row = this.queryOne('SELECT last_insert_rowid() AS id');
    return row ? row.id : null;
  }

  queryAll(sql, params = []) {
    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    stmt.free();
    return rows;
  }

  queryOne(sql, params = []) {
    const rows = this.queryAll(sql, params);
    return rows[0] || null;
  }

  persist() {
    const data = this.db.export();
    const buffer = Buffer.from(data);
    const tmpPath = `${this.dbFilePath}.tmp`;
    fs.writeFileSync(tmpPath, buffer);
    fs.renameSync(tmpPath, this.dbFilePath);
    this.lastSavedAt = nowIso();
  }

  getDbInfo() {
    let sizeBytes = 0;
    try {
      if (fs.existsSync(this.dbFilePath)) {
        sizeBytes = fs.statSync(this.dbFilePath).size;
      }
    } catch {
      sizeBytes = 0;
    }
    return {
      path: this.dbFilePath,
      sizeBytes,
      lastSavedAt: this.lastSavedAt
    };
  }

  getBootstrap() {
    const settingsRows = this.queryAll('SELECT key, value FROM settings');
    const settings = {};
    for (const r of settingsRows) settings[r.key] = r.value;

    const departments = this.queryAll(`
      SELECT d.*,
        (SELECT COUNT(*) FROM tabs t WHERE t.department_id = d.id) AS tab_count,
        (SELECT COUNT(*) FROM boxes b WHERE b.department_id = d.id) AS box_count,
        (SELECT COUNT(*) FROM files f WHERE f.department_id = d.id) AS file_count
      FROM departments d
      ORDER BY d.sort_order ASC, d.id ASC
    `);

    const tabs = this.queryAll(`
      SELECT t.*,
        (SELECT COUNT(*) FROM files f WHERE f.tab_id = t.id) AS file_count,
        (SELECT COUNT(*) FROM boxes b WHERE b.tab_id = t.id) AS box_count
      FROM tabs t
      ORDER BY t.department_id ASC, t.sort_order ASC, t.id ASC
    `).map((t) => ({
      ...t,
      custom_fields: safeJsonParse(t.custom_fields_json, [])
    }));

    const shelves = this.queryAll(`
      SELECT s.*,
        d.name AS department_name,
        d.code AS department_code,
        (SELECT COUNT(*) FROM boxes b WHERE b.shelf_id = s.id) AS box_count,
        (SELECT COUNT(*) FROM files f JOIN boxes b ON f.box_id = b.id WHERE b.shelf_id = s.id) AS file_count
      FROM shelves s
      LEFT JOIN departments d ON s.department_id = d.id
      ORDER BY s.room ASC, s.cabinet ASC, s.code ASC
    `);

    const boxes = this.queryAll(`
      SELECT b.*,
        d.name AS department_name,
        d.code AS department_code,
        d.color AS department_color,
        t.name AS tab_name,
        s.code AS shelf_code,
        s.room AS shelf_room,
        s.cabinet AS shelf_cabinet,
        s.shelf_level AS shelf_level,
        (SELECT COUNT(*) FROM files f WHERE f.box_id = b.id) AS file_count
      FROM boxes b
      LEFT JOIN departments d ON b.department_id = d.id
      LEFT JOIN tabs t ON b.tab_id = t.id
      LEFT JOIN shelves s ON b.shelf_id = s.id
      ORDER BY b.department_id ASC, b.box_code ASC
    `);

    const files = this.queryAll(`
      SELECT f.*,
        d.name AS department_name,
        d.code AS department_code,
        d.color AS department_color,
        t.name AS tab_name,
        b.box_code AS box_code,
        b.label AS box_label,
        s.code AS shelf_code,
        s.room AS shelf_room,
        s.cabinet AS shelf_cabinet,
        s.shelf_level AS shelf_level
      FROM files f
      LEFT JOIN departments d ON f.department_id = d.id
      LEFT JOIN tabs t ON f.tab_id = t.id
      LEFT JOIN boxes b ON f.box_id = b.id
      LEFT JOIN shelves s ON b.shelf_id = s.id
      ORDER BY f.updated_at DESC, f.id DESC
    `).map((f) => ({
      ...f,
      custom_values: safeJsonParse(f.custom_values_json, {})
    }));

    return {
      settings,
      departments,
      tabs,
      shelves,
      boxes,
      files,
      dbInfo: this.getDbInfo()
    };
  }

  // ---------- Settings ----------
  saveSettings(payload) {
    for (const [key, value] of Object.entries(payload || {})) {
      this.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, String(value ?? '')]);
    }
    this.persist();
    return this.getBootstrap();
  }

  // ---------- Departments ----------
  createDepartment(data) {
    const name = (data.name || '').trim();
    if (!name) throw new Error('اسم المصلحة مطلوب');
    const code = (data.code || 'DEP').trim().toUpperCase();
    const maxOrder = this.queryOne('SELECT COALESCE(MAX(sort_order), -1) AS m FROM departments');
    this.run(
      `INSERT INTO departments (name, code, description, officer, color, icon, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, code, data.description || '', data.officer || '', data.color || '#0f5c4d', data.icon || 'building', (maxOrder?.m ?? -1) + 1, nowIso()]
    );
    const id = this.lastInsertId();
    // Create a default tab so the department is immediately usable
    if (data.createDefaultTab !== false) {
      this.run(
        `INSERT INTO tabs (department_id, name, code, description, custom_fields_json, sort_order, created_at)
         VALUES (?, ?, ?, '', '[]', 0, ?)`,
        [id, data.defaultTabName || 'ملفات عامة', 'GEN', nowIso()]
      );
    }
    this.persist();
    return { id, state: this.getBootstrap() };
  }

  updateDepartment(id, data) {
    const name = (data.name || '').trim();
    if (!name) throw new Error('اسم المصلحة مطلوب');
    this.run(
      `UPDATE departments
       SET name = ?, code = ?, description = ?, officer = ?, color = ?, icon = ?, sort_order = COALESCE(?, sort_order)
       WHERE id = ?`,
      [name, (data.code || 'DEP').trim().toUpperCase(), data.description || '', data.officer || '', data.color || '#0f5c4d', data.icon || 'building', data.sort_order ?? null, id]
    );
    this.persist();
    return this.getBootstrap();
  }

  deleteDepartment(id) {
    this.run('DELETE FROM departments WHERE id = ?', [id]);
    this.persist();
    return this.getBootstrap();
  }

  // ---------- Tabs ----------
  createTab(data) {
    const name = (data.name || '').trim();
    if (!name) throw new Error('اسم التبويب مطلوب');
    if (!data.department_id) throw new Error('يرجى اختيار المصلحة');
    const maxOrder = this.queryOne('SELECT COALESCE(MAX(sort_order), -1) AS m FROM tabs WHERE department_id = ?', [data.department_id]);
    this.run(
      `INSERT INTO tabs (department_id, name, code, description, custom_fields_json, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(data.department_id),
        name,
        (data.code || '').trim().toUpperCase(),
        data.description || '',
        JSON.stringify(Array.isArray(data.custom_fields) ? data.custom_fields : []),
        (maxOrder?.m ?? -1) + 1,
        nowIso()
      ]
    );
    const id = this.lastInsertId();
    this.persist();
    return { id, state: this.getBootstrap() };
  }

  updateTab(id, data) {
    const name = (data.name || '').trim();
    if (!name) throw new Error('اسم التبويب مطلوب');
    this.run(
      `UPDATE tabs
       SET name = ?, code = ?, description = ?, custom_fields_json = ?, sort_order = COALESCE(?, sort_order)
       WHERE id = ?`,
      [
        name,
        (data.code || '').trim().toUpperCase(),
        data.description || '',
        JSON.stringify(Array.isArray(data.custom_fields) ? data.custom_fields : []),
        data.sort_order ?? null,
        id
      ]
    );
    this.persist();
    return this.getBootstrap();
  }

  deleteTab(id) {
    this.run('DELETE FROM tabs WHERE id = ?', [id]);
    this.persist();
    return this.getBootstrap();
  }

  reorderTabs(departmentId, orderedIds) {
    if (!Array.isArray(orderedIds)) return this.getBootstrap();
    orderedIds.forEach((tabId, idx) => {
      this.run('UPDATE tabs SET sort_order = ? WHERE id = ? AND department_id = ?', [idx, Number(tabId), Number(departmentId)]);
    });
    this.persist();
    return this.getBootstrap();
  }

  // ---------- Shelves ----------
  createShelf(data) {
    const code = (data.code || '').trim().toUpperCase();
    if (!code) throw new Error('رمز الرف مطلوب');
    this.run(
      `INSERT INTO shelves (code, room, cabinet, shelf_level, capacity, department_id, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        code,
        data.room || 'القاعة الرئيسية',
        data.cabinet || '',
        data.shelf_level || '',
        Number(data.capacity) || 12,
        data.department_id ? Number(data.department_id) : null,
        data.notes || '',
        nowIso()
      ]
    );
    const id = this.lastInsertId();
    this.persist();
    return { id, state: this.getBootstrap() };
  }

  updateShelf(id, data) {
    const code = (data.code || '').trim().toUpperCase();
    if (!code) throw new Error('رمز الرف مطلوب');
    this.run(
      `UPDATE shelves
       SET code = ?, room = ?, cabinet = ?, shelf_level = ?, capacity = ?, department_id = ?, notes = ?
       WHERE id = ?`,
      [
        code,
        data.room || 'القاعة الرئيسية',
        data.cabinet || '',
        data.shelf_level || '',
        Number(data.capacity) || 12,
        data.department_id ? Number(data.department_id) : null,
        data.notes || '',
        id
      ]
    );
    this.persist();
    return this.getBootstrap();
  }

  deleteShelf(id) {
    this.run('DELETE FROM shelves WHERE id = ?', [id]);
    this.persist();
    return this.getBootstrap();
  }

  // ---------- Boxes ----------
  createBox(data) {
    const boxCode = (data.box_code || '').trim().toUpperCase();
    if (!boxCode) throw new Error('رمز العلبة مطلوب');
    if (!data.department_id) throw new Error('يرجى اختيار المصلحة');
    const label = (data.label || boxCode).trim();
    this.run(
      `INSERT INTO boxes (box_code, department_id, tab_id, shelf_id, label, year_from, year_to, capacity, status, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        boxCode,
        Number(data.department_id),
        data.tab_id ? Number(data.tab_id) : null,
        data.shelf_id ? Number(data.shelf_id) : null,
        label,
        data.year_from ? Number(data.year_from) : null,
        data.year_to ? Number(data.year_to) : null,
        Number(data.capacity) || 50,
        data.status || 'open',
        data.notes || '',
        nowIso()
      ]
    );
    const id = this.lastInsertId();
    this.persist();
    return { id, state: this.getBootstrap() };
  }

  updateBox(id, data) {
    const boxCode = (data.box_code || '').trim().toUpperCase();
    if (!boxCode) throw new Error('رمز العلبة مطلوب');
    this.run(
      `UPDATE boxes
       SET box_code = ?, department_id = ?, tab_id = ?, shelf_id = ?, label = ?, year_from = ?, year_to = ?, capacity = ?, status = ?, notes = ?
       WHERE id = ?`,
      [
        boxCode,
        Number(data.department_id),
        data.tab_id ? Number(data.tab_id) : null,
        data.shelf_id ? Number(data.shelf_id) : null,
        (data.label || boxCode).trim(),
        data.year_from ? Number(data.year_from) : null,
        data.year_to ? Number(data.year_to) : null,
        Number(data.capacity) || 50,
        data.status || 'open',
        data.notes || '',
        id
      ]
    );
    this.persist();
    return this.getBootstrap();
  }

  deleteBox(id) {
    this.run('DELETE FROM boxes WHERE id = ?', [id]);
    this.persist();
    return this.getBootstrap();
  }

  // ---------- Files ----------
  createFile(data) {
    const title = (data.title || '').trim();
    const fileNumber = (data.file_number || '').trim();
    if (!title) throw new Error('عنوان / موضوع الملف مطلوب');
    if (!fileNumber) throw new Error('رقم الملف مطلوب');
    if (!data.department_id) throw new Error('يرجى اختيار المصلحة');
    const ts = nowIso();
    const year = data.year ? Number(data.year) : (data.file_date ? Number(String(data.file_date).slice(0, 4)) : new Date().getFullYear());

    this.run(
      `INSERT INTO files (
        file_number, department_id, tab_id, box_id, title, concerned_party,
        file_date, year, status, retention_years, borrowed_by, keywords,
        custom_values_json, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        fileNumber,
        Number(data.department_id),
        data.tab_id ? Number(data.tab_id) : null,
        data.box_id ? Number(data.box_id) : null,
        title,
        data.concerned_party || '',
        data.file_date || '',
        year || null,
        data.status || 'archived',
        Number(data.retention_years) || 10,
        data.borrowed_by || '',
        data.keywords || '',
        JSON.stringify(data.custom_values || {}),
        data.notes || '',
        ts,
        ts
      ]
    );
    const id = this.lastInsertId();
    this.persist();
    return { id, state: this.getBootstrap() };
  }

  updateFile(id, data) {
    const title = (data.title || '').trim();
    const fileNumber = (data.file_number || '').trim();
    if (!title) throw new Error('عنوان / موضوع الملف مطلوب');
    if (!fileNumber) throw new Error('رقم الملف مطلوب');
    const year = data.year ? Number(data.year) : (data.file_date ? Number(String(data.file_date).slice(0, 4)) : null);

    this.run(
      `UPDATE files
       SET file_number = ?, department_id = ?, tab_id = ?, box_id = ?, title = ?,
           concerned_party = ?, file_date = ?, year = ?, status = ?, retention_years = ?,
           borrowed_by = ?, keywords = ?, custom_values_json = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        fileNumber,
        Number(data.department_id),
        data.tab_id ? Number(data.tab_id) : null,
        data.box_id ? Number(data.box_id) : null,
        title,
        data.concerned_party || '',
        data.file_date || '',
        year,
        data.status || 'archived',
        Number(data.retention_years) || 10,
        data.borrowed_by || '',
        data.keywords || '',
        JSON.stringify(data.custom_values || {}),
        data.notes || '',
        nowIso(),
        id
      ]
    );
    this.persist();
    return this.getBootstrap();
  }

  deleteFile(id) {
    this.run('DELETE FROM files WHERE id = ?', [id]);
    this.persist();
    return this.getBootstrap();
  }

  // ---------- Bulk Excel Import & Auto-Organization ----------
  bulkImportFiles(payload) {
    const deptId = Number(payload?.department_id);
    if (!deptId) throw new Error('يرجى اختيار المصلحة المستهدفة');
    const dept = this.queryOne('SELECT * FROM departments WHERE id = ?', [deptId]);
    if (!dept) throw new Error('المصلحة المختارة غير موجودة');

    const rows = Array.isArray(payload?.rows) ? payload.rows : [];
    if (!rows.length) throw new Error('لا توجد صفوف صالحة للاستيراد');

    const opts = {
      default_tab_id: payload?.options?.default_tab_id ? Number(payload.options.default_tab_id) : null,
      auto_create_tabs: payload?.options?.auto_create_tabs !== false,
      auto_create_shelves: payload?.options?.auto_create_shelves !== false,
      auto_create_boxes: payload?.options?.auto_create_boxes !== false,
      auto_box_if_missing: Boolean(payload?.options?.auto_box_if_missing),
      box_capacity: Math.max(1, Number(payload?.options?.box_capacity) || 50),
      prefix_box_with_dept: payload?.options?.prefix_box_with_dept !== false,
      skip_duplicates: payload?.options?.skip_duplicates !== false,
      default_room: String(payload?.options?.default_room || 'القاعة الرئيسية').trim() || 'القاعة الرئيسية'
    };

    const deptCode = String(dept.code || 'ARC').toUpperCase();
    const ts = nowIso();
    const currentYear = new Date().getFullYear();

    const summary = {
      imported: 0,
      skipped: 0,
      createdTabs: 0,
      createdShelves: 0,
      createdBoxes: 0
    };

    // Build lookup caches for speed
    const tabMap = new Map();
    this.queryAll('SELECT * FROM tabs WHERE department_id = ?', [deptId]).forEach((t) => {
      tabMap.set(String(t.name).trim().toLowerCase(), t);
    });
    let maxTabOrder = (this.queryOne('SELECT COALESCE(MAX(sort_order), -1) AS m FROM tabs WHERE department_id = ?', [deptId])?.m ?? -1);

    const shelfMap = new Map();
    this.queryAll('SELECT * FROM shelves').forEach((s) => {
      shelfMap.set(String(s.code).trim().toUpperCase(), s);
    });

    const boxMap = new Map();
    const boxFileCounts = new Map();
    let maxBoxSeq = 0;
    const boxPrefix = `${deptCode}-B`;
    this.queryAll('SELECT b.*, (SELECT COUNT(*) FROM files f WHERE f.box_id = b.id) AS file_count FROM boxes b').forEach((b) => {
      const codeUp = String(b.box_code).trim().toUpperCase();
      boxMap.set(codeUp, b);
      boxFileCounts.set(b.id, Number(b.file_count) || 0);
      if (b.department_id === deptId && codeUp.startsWith(boxPrefix)) {
        const n = parseInt(codeUp.slice(boxPrefix.length), 10);
        if (!Number.isNaN(n) && n > maxBoxSeq) maxBoxSeq = n;
      }
    });

    const existingFileNums = new Set();
    const maxFileSeqByYear = new Map();
    this.queryAll('SELECT file_number FROM files WHERE department_id = ?', [deptId]).forEach((f) => {
      const fn = String(f.file_number).trim();
      existingFileNums.add(fn.toLowerCase());
      const m = fn.match(new RegExp(`^${deptCode}-(\\d{4})-(\\d+)$`, 'i'));
      if (m) {
        const y = Number(m[1]);
        const seq = Number(m[2]);
        if (seq > (maxFileSeqByYear.get(y) || 0)) maxFileSeqByYear.set(y, seq);
      }
    });

    const normalizeBoxCode = (rawBox) => {
      const clean = String(rawBox || '').trim().replace(/\s+/g, '-').toUpperCase();
      if (!clean) return '';
      if (!opts.prefix_box_with_dept || clean.startsWith(`${deptCode}-`)) return clean;
      if (/^\d+$/.test(clean)) return `${deptCode}-B${clean.padStart(2, '0')}`;
      return `${deptCode}-${clean}`;
    };

    const normalizeStatus = (raw) => {
      const v = String(raw || '').trim().toLowerCase();
      if (!v) return 'archived';
      if (v.includes('معار') || v.includes('مُعار') || v.includes('borrow') || v.includes('prêt')) return 'borrowed';
      if (v.includes('نشط') || v.includes('جاري') || v.includes('active') || v.includes('en cours')) return 'active';
      if (v.includes('إتلاف') || v.includes('اتلاف') || v.includes('dispos')) return 'disposal';
      return 'archived';
    };

    const nextSeqFileNumber = (year) => {
      const y = year || currentYear;
      const next = (maxFileSeqByYear.get(y) || 0) + 1;
      maxFileSeqByYear.set(y, next);
      return `${deptCode}-${y}-${String(next).padStart(4, '0')}`;
    };

    let activeAutoBox = null;

    this.db.run('BEGIN TRANSACTION;');
    try {
      for (const row of rows) {
        const title = String(row.title || '').trim();
        if (!title) {
          summary.skipped += 1;
          continue;
        }

        // Year & Date
        let fileDate = String(row.file_date || '').trim();
        let year = row.year ? parseInt(String(row.year), 10) : NaN;
        if (Number.isNaN(year) && fileDate) {
          const ym = fileDate.match(/(\d{4})/);
          if (ym) year = Number(ym[1]);
        }
        if (Number.isNaN(year) || year < 1900 || year > 2100) year = currentYear;

        // File number
        let fileNumber = String(row.file_number || '').trim();
        if (!fileNumber) {
          fileNumber = nextSeqFileNumber(year);
        } else if (opts.skip_duplicates && existingFileNums.has(fileNumber.toLowerCase())) {
          summary.skipped += 1;
          continue;
        }
        existingFileNums.add(fileNumber.toLowerCase());

        // Tab resolution
        let tabId = opts.default_tab_id;
        const tabName = String(row.tab_name || '').trim();
        if (tabName) {
          const key = tabName.toLowerCase();
          if (tabMap.has(key)) {
            tabId = tabMap.get(key).id;
          } else if (opts.auto_create_tabs) {
            maxTabOrder += 1;
            this.run(
              `INSERT INTO tabs (department_id, name, code, description, custom_fields_json, sort_order, created_at)
               VALUES (?, ?, '', 'تم إنشاؤه تلقائياً عند استيراد Excel', '[]', ?, ?)`,
              [deptId, tabName, maxTabOrder, ts]
            );
            const newTabId = this.lastInsertId();
            tabMap.set(key, { id: newTabId, name: tabName });
            tabId = newTabId;
            summary.createdTabs += 1;
          }
        }

        // Shelf resolution
        let shelfId = null;
        const rawShelf = String(row.shelf_code || '').trim().toUpperCase();
        if (rawShelf) {
          if (shelfMap.has(rawShelf)) {
            shelfId = shelfMap.get(rawShelf).id;
          } else if (opts.auto_create_shelves) {
            this.run(
              `INSERT INTO shelves (code, room, cabinet, shelf_level, capacity, department_id, notes, created_at)
               VALUES (?, ?, '', '', 12, ?, 'تم إنشاؤه تلقائياً عند استيراد Excel', ?)`,
              [rawShelf, opts.default_room, deptId, ts]
            );
            const newShelfId = this.lastInsertId();
            const shelfObj = { id: newShelfId, code: rawShelf };
            shelfMap.set(rawShelf, shelfObj);
            shelfId = newShelfId;
            summary.createdShelves += 1;
          }
        }

        // Box resolution
        let boxId = null;
        const normBox = normalizeBoxCode(row.box_code);
        if (normBox) {
          if (boxMap.has(normBox)) {
            const existingBox = boxMap.get(normBox);
            boxId = existingBox.id;
            // If existing box has no shelf yet and row provides one, link it
            if (!existingBox.shelf_id && shelfId) {
              this.run('UPDATE boxes SET shelf_id = ? WHERE id = ?', [shelfId, boxId]);
              existingBox.shelf_id = shelfId;
            }
          } else if (opts.auto_create_boxes) {
            const boxLabel = tabName ? `${tabName} (${year})` : `علبة مستوردة ${normBox}`;
            this.run(
              `INSERT INTO boxes (box_code, department_id, tab_id, shelf_id, label, year_from, year_to, capacity, status, notes, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', 'تم إنشاؤها تلقائياً عند استيراد Excel', ?)`,
              [normBox, deptId, tabId || null, shelfId || null, boxLabel, year, year, opts.box_capacity, ts]
            );
            const newBoxId = this.lastInsertId();
            boxMap.set(normBox, { id: newBoxId, box_code: normBox, department_id: deptId, shelf_id: shelfId });
            boxFileCounts.set(newBoxId, 0);
            boxId = newBoxId;
            summary.createdBoxes += 1;
          }
        } else if (opts.auto_box_if_missing) {
          if (!activeAutoBox || (boxFileCounts.get(activeAutoBox.id) || 0) >= opts.box_capacity) {
            maxBoxSeq += 1;
            const autoCode = `${deptCode}-B${String(maxBoxSeq).padStart(2, '0')}`;
            const autoLabel = `${dept.name} — دفعة استيراد ${year} (${maxBoxSeq})`;
            this.run(
              `INSERT INTO boxes (box_code, department_id, tab_id, shelf_id, label, year_from, year_to, capacity, status, notes, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', 'توزيع تلقائي عند استيراد Excel', ?)`,
              [autoCode, deptId, tabId || null, shelfId || null, autoLabel, year, year, opts.box_capacity, ts]
            );
            const newBoxId = this.lastInsertId();
            activeAutoBox = { id: newBoxId, box_code: autoCode, department_id: deptId, shelf_id: shelfId };
            boxMap.set(autoCode, activeAutoBox);
            boxFileCounts.set(newBoxId, 0);
            summary.createdBoxes += 1;
          }
          boxId = activeAutoBox.id;
        }

        if (boxId) {
          boxFileCounts.set(boxId, (boxFileCounts.get(boxId) || 0) + 1);
        }

        this.run(
          `INSERT INTO files (
            file_number, department_id, tab_id, box_id, title, concerned_party,
            file_date, year, status, retention_years, borrowed_by, keywords,
            custom_values_json, notes, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 10, '', ?, '{}', ?, ?, ?)`,
          [
            fileNumber,
            deptId,
            tabId || null,
            boxId || null,
            title,
            String(row.concerned_party || '').trim(),
            fileDate,
            year,
            normalizeStatus(row.status),
            String(row.keywords || '').trim(),
            String(row.notes || '').trim(),
            ts,
            ts
          ]
        );
        summary.imported += 1;
      }
      this.db.run('COMMIT;');
    } catch (err) {
      this.db.run('ROLLBACK;');
      throw err;
    }

    this.persist();
    return { summary, state: this.getBootstrap() };
  }


  // ---------- Backup & Restore ----------
  exportToFile(destPath) {
    this.persist();
    fs.copyFileSync(this.dbFilePath, destPath);
    const ts = nowIso();
    this.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['last_backup_at', ts]);
    this.persist();
    return { destPath, lastBackupAt: ts, state: this.getBootstrap() };
  }

  importFromFile(srcPath) {
    const buffer = fs.readFileSync(srcPath);
    // Validate database opens cleanly before replacing active db
    const testDb = new this.SQL.Database(buffer);
    const check = testDb.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='departments'");
    if (!check.length || !check[0].values.length) {
      testDb.close();
      throw new Error('الملف المختار ليس نسخة احتياطية صالحة لبرنامج أرشيف البلدية');
    }
    testDb.close();

    // Save safety copy of current DB first
    const safetyBackup = `${this.dbFilePath}.before-restore`;
    if (fs.existsSync(this.dbFilePath)) {
      fs.copyFileSync(this.dbFilePath, safetyBackup);
    }

    fs.writeFileSync(this.dbFilePath, buffer);
    if (this.db) this.db.close();
    this.db = new this.SQL.Database(buffer);
    this.db.run('PRAGMA foreign_keys = ON;');
    this.createSchema();
    this.persist();
    return this.getBootstrap();
  }
}

function safeJsonParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

module.exports = { ArchiveDatabase };
