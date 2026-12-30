import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Box,
  Database,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Layers,
  LayoutDashboard,
  MapPin,
  Moon,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Settings,
  Sun,
  Trash2,
  Upload
} from 'lucide-react';
import { api, isDesktop } from './lib/api';
import {
  BOX_STATUS_MAP,
  FILE_STATUS_MAP,
  buildFilesCsv,
  formatBytes,
  formatDateAr
} from './lib/helpers';
import {
  BoxLabelModal,
  BoxModal,
  ConfirmModal,
  DepartmentModal,
  FileModal,
  ShelfModal,
  TabModal
} from './components/Modals';
import { ImportExcelModal } from './components/ImportExcelModal';

export default function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Navigation: dashboard | search | boxes | shelves | settings | dept:<id>
  const [activeView, setActiveView] = useState('dashboard');
  const [deptSubView, setDeptSubView] = useState('files'); // files | boxes
  const [activeTabFilter, setActiveTabFilter] = useState('all');

  // Search & filters
  const [globalQuery, setGlobalQuery] = useState('');
  const [filterBox, setFilterBox] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterYear, setFilterYear] = useState('all');
  const [filterDeptGlobal, setFilterDeptGlobal] = useState('all');
  const [boxesDeptFilter, setBoxesDeptFilter] = useState('all');

  // Modals
  const [modal, setModal] = useState(null);
  const [toasts, setToasts] = useState([]);

  // Settings form state
  const [settingsForm, setSettingsForm] = useState({
    municipality_name: '',
    wilaya: '',
    archive_director: ''
  });

  const notify = (message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  };

  useEffect(() => {
    (async () => {
      try {
        const boot = await api.bootstrap();
        setData(boot);
        setSettingsForm({
          municipality_name: boot.settings?.municipality_name || '',
          wilaya: boot.settings?.wilaya || '',
          archive_director: boot.settings?.archive_director || ''
        });
        document.documentElement.dataset.theme = boot.settings?.theme || 'light';
      } catch (err) {
        notify(err.message || 'تعذر فتح قاعدة البيانات', 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const applyState = (nextState) => {
    setData(nextState);
    setSettingsForm({
      municipality_name: nextState.settings?.municipality_name || '',
      wilaya: nextState.settings?.wilaya || '',
      archive_director: nextState.settings?.archive_director || ''
    });
  };

  const activeDeptId = activeView.startsWith('dept:') ? Number(activeView.split(':')[1]) : null;
  const activeDept = useMemo(
    () => (data?.departments || []).find((d) => d.id === activeDeptId) || null,
    [data, activeDeptId]
  );

  const activeDeptTabs = useMemo(
    () => (data?.tabs || []).filter((t) => t.department_id === activeDeptId),
    [data, activeDeptId]
  );

  const yearsList = useMemo(() => {
    const set = new Set();
    (data?.files || []).forEach((f) => {
      if (f.year) set.add(String(f.year));
    });
    return [...set].sort((a, b) => Number(b) - Number(a));
  }, [data]);

  const toggleTheme = async () => {
    if (!data) return;
    const nextTheme = data.settings?.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = nextTheme;
    const nextState = await api.saveSettings({ theme: nextTheme });
    applyState(nextState);
  };

  const openDepartment = (deptId) => {
    setActiveView(`dept:${deptId}`);
    setActiveTabFilter('all');
    setDeptSubView('files');
    setFilterBox('all');
    setFilterStatus('all');
    setFilterYear('all');
  };

  // Filtered files for current department view
  const deptFiles = useMemo(() => {
    if (!data || !activeDeptId) return [];
    const q = globalQuery.trim().toLowerCase();
    return data.files.filter((f) => {
      if (f.department_id !== activeDeptId) return false;
      if (activeTabFilter !== 'all' && f.tab_id !== Number(activeTabFilter)) return false;
      if (filterBox !== 'all' && f.box_id !== Number(filterBox)) return false;
      if (filterStatus !== 'all' && f.status !== filterStatus) return false;
      if (filterYear !== 'all' && String(f.year) !== filterYear) return false;
      if (q) {
        const hay = `${f.file_number} ${f.title} ${f.concerned_party} ${f.keywords} ${f.box_code} ${f.shelf_code} ${f.tab_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, activeDeptId, activeTabFilter, filterBox, filterStatus, filterYear, globalQuery]);

  // Global search results
  const globalSearchResults = useMemo(() => {
    if (!data) return [];
    const q = globalQuery.trim().toLowerCase();
    return data.files.filter((f) => {
      if (filterDeptGlobal !== 'all' && f.department_id !== Number(filterDeptGlobal)) return false;
      if (filterStatus !== 'all' && f.status !== filterStatus) return false;
      if (filterYear !== 'all' && String(f.year) !== filterYear) return false;
      if (q) {
        const hay = `${f.file_number} ${f.title} ${f.concerned_party} ${f.keywords} ${f.box_code} ${f.box_label} ${f.shelf_code} ${f.shelf_room} ${f.department_name} ${f.tab_name} ${f.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, globalQuery, filterDeptGlobal, filterStatus, filterYear]);

  const deptBoxes = useMemo(
    () => (data?.boxes || []).filter((b) => b.department_id === activeDeptId),
    [data, activeDeptId]
  );

  const visibleBoxes = useMemo(() => {
    if (!data) return [];
    const q = globalQuery.trim().toLowerCase();
    return data.boxes.filter((b) => {
      if (boxesDeptFilter !== 'all' && b.department_id !== Number(boxesDeptFilter)) return false;
      if (q) {
        const hay = `${b.box_code} ${b.label} ${b.department_name} ${b.tab_name} ${b.shelf_code} ${b.shelf_room}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, boxesDeptFilter, globalQuery]);

  // ---------- Handlers ----------
  const handleExportCsv = async (filesToExport, prefix) => {
    try {
      const csv = buildFilesCsv(filesToExport);
      const stamp = new Date().toISOString().slice(0, 10);
      const res = await api.exportCsv(`${prefix}-${stamp}.csv`, csv);
      if (!res?.canceled) notify('تم تصدير السجل بنجاح بصيغة Excel (CSV)');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleBackup = async () => {
    try {
      const res = await api.backupDatabase();
      if (!res?.canceled && res?.state) {
        applyState(res.state);
        notify('تم حفظ النسخة الاحتياطية بنجاح');
      }
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleRestore = async () => {
    try {
      const res = await api.restoreDatabase();
      if (!res?.canceled && res?.state) {
        applyState(res.state);
        notify('تمت استعادة قاعدة البيانات بنجاح');
      }
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      const next = await api.saveSettings(settingsForm);
      applyState(next);
      notify('تم حفظ إعدادات البلدية بنجاح');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 14 }}>
        <Archive size={42} color="#0f5c4d" />
        <strong style={{ fontSize: 16 }}>جارٍ تحميل قاعدة بيانات أرشيف البلدية...</strong>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ padding: 40, textAlign: 'center' }}>
        <h2>تعذر تشغيل قاعدة البيانات</h2>
      </div>
    );
  }

  const totalBorrowed = data.files.filter((f) => f.status === 'borrowed').length;

  return (
    <div className="app-shell">
      {/* ---------- Sidebar ---------- */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <Archive size={22} />
          </div>
          <div className="brand-text">
            <h1>أرشيف البلدية</h1>
            <p>{data.settings.municipality_name || 'نظام إدارة الأرشيف'}</p>
          </div>
        </div>

        <div className="sidebar-scroll">
          <div className="nav-section-label">القائمة الرئيسية</div>
          <button
            className={`nav-item ${activeView === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveView('dashboard')}
          >
            <LayoutDashboard size={17} />
            <span className="nav-item-label">لوحة التحكم</span>
          </button>
          <button
            className={`nav-item ${activeView === 'search' ? 'active' : ''}`}
            onClick={() => setActiveView('search')}
          >
            <Search size={17} />
            <span className="nav-item-label">البحث الشامل</span>
            <span className="nav-count">{data.files.length}</span>
          </button>
          <button
            className={`nav-item ${activeView === 'boxes' ? 'active' : ''}`}
            onClick={() => setActiveView('boxes')}
          >
            <Box size={17} />
            <span className="nav-item-label">العلب والأرشيف</span>
            <span className="nav-count">{data.boxes.length}</span>
          </button>
          <button
            className={`nav-item ${activeView === 'shelves' ? 'active' : ''}`}
            onClick={() => setActiveView('shelves')}
          >
            <Layers size={17} />
            <span className="nav-item-label">الرفوف والخزائن</span>
            <span className="nav-count">{data.shelves.length}</span>
          </button>

          <div className="nav-section-label" style={{ marginTop: 10 }}>
            <span>المصالح البلدية ({data.departments.length})</span>
            <button
              type="button"
              className="nav-section-add"
              title="إضافة مصلحة جديدة"
              onClick={() => setModal({ type: 'dept', initial: null })}
            >
              <Plus size={14} />
            </button>
          </div>

          {data.departments.map((dept) => (
            <button
              key={dept.id}
              className={`nav-item ${activeDeptId === dept.id ? 'active' : ''}`}
              onClick={() => openDepartment(dept.id)}
              title={dept.name}
            >
              <span className="dept-dot" style={{ background: dept.color || '#0f5c4d' }} />
              <span className="nav-item-label">{dept.name}</span>
              <span className="nav-count">{dept.file_count}</span>
            </button>
          ))}

          <div className="nav-section-label" style={{ marginTop: 12 }}>النظام</div>
          <button
            className={`nav-item ${activeView === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveView('settings')}
          >
            <Settings size={17} />
            <span className="nav-item-label">الإعدادات والنسخ الاحتياطي</span>
          </button>
        </div>

        <div className="sidebar-footer">
          <div className="db-status-card">
            <span className="status-dot-live" />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 700, color: '#eef7f4' }}>
                {isDesktop ? 'SQLite محفوظة تلقائياً' : 'وضع المعاينة المحلي'}
              </div>
              <div style={{ fontSize: 10.5, opacity: 0.78 }} className="mono">
                {formatBytes(data.dbInfo?.sizeBytes)}
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* ---------- Main Area ---------- */}
      <main className="main-area">
        <header className="topbar">
          <div className="global-search-wrap">
            <Search size={17} />
            <input
              type="text"
              className="global-search-input"
              placeholder="ابحث برقم الملف، العنوان، المواطن، رمز العلبة، أو الرف..."
              value={globalQuery}
              onChange={(e) => {
                setGlobalQuery(e.target.value);
                if (activeView === 'dashboard' && e.target.value.trim().length > 0) {
                  setActiveView('search');
                }
              }}
            />
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                setModal({
                  type: 'file',
                  initial: null,
                  defaultDeptId: activeDeptId || data.departments[0]?.id,
                  defaultTabId: activeTabFilter !== 'all' ? Number(activeTabFilter) : ''
                })
              }
            >
              <Plus size={16} /> ملف جديد
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={handleBackup}
              title="نسخة احتياطية سريعة"
            >
              <Save size={17} />
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={toggleTheme}
              title="تبديل المظهر الفاتح / الداكن"
            >
              {data.settings?.theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>

        <div className="content-scroll">
          {/* ==================== DASHBOARD ==================== */}
          {activeView === 'dashboard' && (
            <>
              <div className="page-header">
                <div className="page-title-group">
                  <h2>لوحة التحكم — {data.settings.municipality_name}</h2>
                  <p className="page-subtitle">
                    ولاية {data.settings.wilaya || '—'} • نظرة شاملة على أرشيف المصالح والعلب والرفوف
                  </p>
                </div>
                <div className="page-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setModal({ type: 'importExcel', defaultDeptId: data.departments[0]?.id })}
                  >
                    <FileSpreadsheet size={16} /> استيراد جدول Excel
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setModal({ type: 'dept', initial: null })}>
                    <FolderPlus size={16} /> إضافة مصلحة
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setModal({ type: 'box', initial: null })}>
                    <Box size={16} /> إنشاء علبة
                  </button>
                </div>
              </div>

              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-icon" style={{ background: 'var(--tone-emerald-bg)', color: 'var(--tone-emerald-fg)' }}>
                    <FileText size={22} />
                  </div>
                  <div>
                    <div className="kpi-label">إجمالي الملفات المؤرشفة</div>
                    <div className="kpi-value">{data.files.length}</div>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-icon" style={{ background: 'var(--tone-blue-bg)', color: 'var(--tone-blue-fg)' }}>
                    <FolderOpen size={22} />
                  </div>
                  <div>
                    <div className="kpi-label">المصالح البلدية</div>
                    <div className="kpi-value">{data.departments.length}</div>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-icon" style={{ background: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }}>
                    <Box size={22} />
                  </div>
                  <div>
                    <div className="kpi-label">علب الأرشيف</div>
                    <div className="kpi-value">{data.boxes.length}</div>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-icon" style={{ background: totalBorrowed > 0 ? 'var(--tone-amber-bg)' : 'var(--tone-slate-bg)', color: totalBorrowed > 0 ? 'var(--tone-amber-fg)' : 'var(--tone-slate-fg)' }}>
                    <Layers size={22} />
                  </div>
                  <div>
                    <div className="kpi-label">الرفوف / المُعارة</div>
                    <div className="kpi-value">
                      {data.shelves.length} <span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 600 }}>/ {totalBorrowed}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="page-header" style={{ marginBottom: 12 }}>
                <div className="page-title-group">
                  <h2 style={{ fontSize: 17 }}>أرشيف المصالح (اضغط للدخول إلى كل مصلحة)</h2>
                </div>
              </div>

              <div className="dept-grid" style={{ marginBottom: 24 }}>
                {data.departments.map((dept) => (
                  <div key={dept.id} className="dept-card" onClick={() => openDepartment(dept.id)}>
                    <div className="dept-card-top">
                      <div style={{ display: 'flex', gap: 11, alignItems: 'center', minWidth: 0 }}>
                        <div className="dept-badge-icon" style={{ background: dept.color || '#0f5c4d' }}>
                          {dept.code}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <h3>{dept.name}</h3>
                          <p>{dept.officer || 'مصلحة بلدية'}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon btn-sm"
                        title="تعديل المصلحة"
                        onClick={(e) => {
                          e.stopPropagation();
                          setModal({ type: 'dept', initial: dept });
                        }}
                      >
                        <Edit3 size={14} />
                      </button>
                    </div>
                    {dept.description && (
                      <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                        {dept.description}
                      </p>
                    )}
                    <div className="dept-metrics">
                      <div className="dept-metric">
                        <strong>{dept.tab_count}</strong>
                        <span>تبويب</span>
                      </div>
                      <div className="dept-metric">
                        <strong>{dept.box_count}</strong>
                        <span>علبة</span>
                      </div>
                      <div className="dept-metric">
                        <strong>{dept.file_count}</strong>
                        <span>ملف</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="panel">
                <div className="panel-header">
                  <h3 className="panel-title">آخر الملفات المضافة أو المحدّثة</h3>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveView('search')}>
                    عرض الكل ({data.files.length})
                  </button>
                </div>
                <FilesTable
                  files={data.files.slice(0, 6)}
                  showDept
                  onEdit={(f) => setModal({ type: 'file', initial: f })}
                  onDelete={(f) => setModal({ type: 'confirmDeleteFile', item: f })}
                />
              </div>
            </>
          )}

          {/* ==================== DEPARTMENT WORKSPACE ==================== */}
          {activeDept && (
            <>
              <div className="page-header">
                <div className="page-title-group">
                  <h2>
                    <span className="dept-badge-icon" style={{ background: activeDept.color || '#0f5c4d', width: 34, height: 34, fontSize: 11 }}>
                      {activeDept.code}
                    </span>
                    {activeDept.name}
                  </h2>
                  <p className="page-subtitle">
                    {activeDept.description || 'أرشيف مستقل للمصلحة'}
                    {activeDept.officer ? ` • المسؤول: ${activeDept.officer}` : ''}
                  </p>
                </div>
                <div className="page-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setModal({ type: 'dept', initial: activeDept })}
                  >
                    <Edit3 size={14} /> تعديل المصلحة
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setModal({ type: 'importExcel', defaultDeptId: activeDept.id })}
                  >
                    <FileSpreadsheet size={14} /> استيراد Excel
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleExportCsv(deptFiles, `archive-${activeDept.code}`)}
                  >
                    <Download size={14} /> تصدير Excel
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setModal({ type: 'box', initial: null, defaultDeptId: activeDept.id })}
                  >
                    <Box size={14} /> علبة جديدة
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      setModal({
                        type: 'file',
                        initial: null,
                        defaultDeptId: activeDept.id,
                        defaultTabId: activeTabFilter !== 'all' ? Number(activeTabFilter) : ''
                      })
                    }
                  >
                    <Plus size={14} /> أرشفة ملف
                  </button>
                </div>
              </div>

              {/* Flexible Dynamic Tabs Bar */}
              <div className="tabs-bar">
                <button
                  type="button"
                  className={`tab-chip ${deptSubView === 'files' && activeTabFilter === 'all' ? 'active' : ''}`}
                  onClick={() => {
                    setDeptSubView('files');
                    setActiveTabFilter('all');
                  }}
                >
                  جميع الملفات
                  <span className="tab-chip-count">{activeDept.file_count}</span>
                </button>

                {activeDeptTabs.map((tab) => (
                  <div key={tab.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                    <button
                      type="button"
                      className={`tab-chip ${deptSubView === 'files' && activeTabFilter === String(tab.id) ? 'active' : ''}`}
                      onClick={() => {
                        setDeptSubView('files');
                        setActiveTabFilter(String(tab.id));
                      }}
                    >
                      {tab.name}
                      <span className="tab-chip-count">{tab.file_count}</span>
                    </button>
                    {deptSubView === 'files' && activeTabFilter === String(tab.id) && (
                      <>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon btn-sm"
                          style={{ width: 28, height: 28 }}
                          title="تعديل هذا التبويب"
                          onClick={() => setModal({ type: 'tab', initial: tab, departmentId: activeDept.id })}
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon btn-sm"
                          style={{ width: 28, height: 28, color: 'var(--tone-rose-fg)' }}
                          title="حذف هذا التبويب"
                          onClick={() => setModal({ type: 'confirmDeleteTab', item: tab })}
                        >
                          <Trash2 size={13} />
                        </button>
                      </>
                    )}
                  </div>
                ))}

                <button
                  type="button"
                  className="tab-chip tab-chip-add"
                  onClick={() => setModal({ type: 'tab', initial: null, departmentId: activeDept.id })}
                >
                  <Plus size={14} /> تبويب جديد
                </button>

                <button
                  type="button"
                  className={`tab-chip ${deptSubView === 'boxes' ? 'active' : ''}`}
                  style={{ marginRight: 'auto' }}
                  onClick={() => setDeptSubView('boxes')}
                >
                  <Box size={14} /> علب المصلحة
                  <span className="tab-chip-count">{deptBoxes.length}</span>
                </button>
              </div>

              {deptSubView === 'files' ? (
                <div className="panel">
                  <div className="filter-bar">
                    <select className="filter-select" value={filterBox} onChange={(e) => setFilterBox(e.target.value)}>
                      <option value="all">جميع العلب ({deptBoxes.length})</option>
                      {deptBoxes.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.box_code} — {b.label}
                        </option>
                      ))}
                    </select>
                    <select className="filter-select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                      <option value="all">جميع الحالات</option>
                      <option value="archived">محفوظ نهائياً</option>
                      <option value="active">نشط (جاري)</option>
                      <option value="borrowed">مُعار</option>
                      <option value="disposal">مقترح للإتلاف</option>
                    </select>
                    <select className="filter-select" value={filterYear} onChange={(e) => setFilterYear(e.target.value)}>
                      <option value="all">جميع السنوات</option>
                      {yearsList.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                    <span style={{ marginRight: 'auto', fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                      عدد النتائج: <strong className="mono">{deptFiles.length}</strong>
                    </span>
                  </div>

                  <FilesTable
                    files={deptFiles}
                    showDept={false}
                    onEdit={(f) => setModal({ type: 'file', initial: f })}
                    onDelete={(f) => setModal({ type: 'confirmDeleteFile', item: f })}
                    emptyAction={() =>
                      setModal({
                        type: 'file',
                        initial: null,
                        defaultDeptId: activeDept.id,
                        defaultTabId: activeTabFilter !== 'all' ? Number(activeTabFilter) : ''
                      })
                    }
                  />
                </div>
              ) : (
                <BoxesGrid
                  boxes={deptBoxes}
                  onEdit={(b) => setModal({ type: 'box', initial: b })}
                  onDelete={(b) => setModal({ type: 'confirmDeleteBox', item: b })}
                  onPrintLabel={(b) => setModal({ type: 'boxLabel', box: b })}
                  onOpenBoxFiles={(b) => {
                    setDeptSubView('files');
                    setActiveTabFilter('all');
                    setFilterBox(String(b.id));
                  }}
                />
              )}
            </>
          )}

          {/* ==================== GLOBAL SEARCH ==================== */}
          {activeView === 'search' && (
            <>
              <div className="page-header">
                <div className="page-title-group">
                  <h2>البحث الشامل في الأرشيف</h2>
                  <p className="page-subtitle">بحث فوري عبر جميع المصالح، التبويبات، العلب، الرفوف، وأرقام الملفات</p>
                </div>
                <div className="page-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setModal({ type: 'importExcel', defaultDeptId: data.departments[0]?.id })}
                  >
                    <FileSpreadsheet size={16} /> استيراد Excel
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleExportCsv(globalSearchResults, 'baladiya-archive-all')}
                  >
                    <Download size={16} /> تصدير النتائج Excel
                  </button>
                </div>
              </div>

              <div className="panel">
                <div className="filter-bar">
                  <select className="filter-select" value={filterDeptGlobal} onChange={(e) => setFilterDeptGlobal(e.target.value)}>
                    <option value="all">جميع المصالح</option>
                    {data.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <select className="filter-select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                    <option value="all">جميع الحالات</option>
                    <option value="archived">محفوظ نهائياً</option>
                    <option value="active">نشط (جاري)</option>
                    <option value="borrowed">مُعار</option>
                    <option value="disposal">مقترح للإتلاف</option>
                  </select>
                  <select className="filter-select" value={filterYear} onChange={(e) => setFilterYear(e.target.value)}>
                    <option value="all">جميع السنوات</option>
                    {yearsList.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                  <span style={{ marginRight: 'auto', fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                    النتائج المطابقة: <strong className="mono">{globalSearchResults.length}</strong>
                  </span>
                </div>

                <FilesTable
                  files={globalSearchResults}
                  showDept
                  onEdit={(f) => setModal({ type: 'file', initial: f })}
                  onDelete={(f) => setModal({ type: 'confirmDeleteFile', item: f })}
                />
              </div>
            </>
          )}

          {/* ==================== BOXES ==================== */}
          {activeView === 'boxes' && (
            <>
              <div className="page-header">
                <div className="page-title-group">
                  <h2>إدارة علب الأرشيف</h2>
                  <p className="page-subtitle">تنظيم العلب وربطها بالمصالح والتبويبات والرفوف مع طباعة بطاقات العلب</p>
                </div>
                <div className="page-actions">
                  <select className="filter-select" value={boxesDeptFilter} onChange={(e) => setBoxesDeptFilter(e.target.value)}>
                    <option value="all">جميع المصالح</option>
                    {data.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn btn-primary" onClick={() => setModal({ type: 'box', initial: null })}>
                    <Plus size={16} /> علبة جديدة
                  </button>
                </div>
              </div>

              <BoxesGrid
                boxes={visibleBoxes}
                onEdit={(b) => setModal({ type: 'box', initial: b })}
                onDelete={(b) => setModal({ type: 'confirmDeleteBox', item: b })}
                onPrintLabel={(b) => setModal({ type: 'boxLabel', box: b })}
                onOpenBoxFiles={(b) => {
                  setActiveView(`dept:${b.department_id}`);
                  setDeptSubView('files');
                  setActiveTabFilter('all');
                  setFilterBox(String(b.id));
                }}
              />
            </>
          )}

          {/* ==================== SHELVES ==================== */}
          {activeView === 'shelves' && (
            <>
              <div className="page-header">
                <div className="page-title-group">
                  <h2>إدارة الرفوف والخزائن</h2>
                  <p className="page-subtitle">خريطة التخزين الفعلي داخل قاعات الأرشيف (القاعة، الخزانة، الرف، السعة)</p>
                </div>
                <div className="page-actions">
                  <button type="button" className="btn btn-primary" onClick={() => setModal({ type: 'shelf', initial: null })}>
                    <Plus size={16} /> إضافة رف / خزانة
                  </button>
                </div>
              </div>

              <div className="storage-grid">
                {data.shelves.map((shelf) => {
                  const pct = Math.min(100, Math.round((shelf.box_count / (shelf.capacity || 1)) * 100));
                  return (
                    <div key={shelf.id} className="storage-card">
                      <div className="storage-card-header">
                        <div>
                          <span className="code-tag">{shelf.code}</span>
                          <h3 style={{ margin: '8px 0 2px', fontSize: 15.5, fontWeight: 800 }}>
                            {shelf.room} — {shelf.cabinet || 'خزانة'} {shelf.shelf_level}
                          </h3>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {shelf.department_name ? `مخصص لـ: ${shelf.department_name}` : 'رف مشترك بين المصالح'}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon btn-sm"
                            onClick={() => setModal({ type: 'shelf', initial: shelf })}
                            title="تعديل"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon btn-sm"
                            style={{ color: 'var(--tone-rose-fg)' }}
                            onClick={() => setModal({ type: 'confirmDeleteShelf', item: shelf })}
                            title="حذف"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5, color: 'var(--text-secondary)' }}>
                          <span>إشغال العلب</span>
                          <strong className="mono">
                            {shelf.box_count} / {shelf.capacity} ({shelf.file_count} ملف)
                          </strong>
                        </div>
                        <div className="progress-track">
                          <div
                            className={`progress-fill ${pct >= 100 ? 'full' : pct >= 80 ? 'warn' : ''}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {shelf.notes && (
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>{shelf.notes}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* ==================== SETTINGS & BACKUP ==================== */}
          {activeView === 'settings' && (
            <>
              <div className="page-header">
                <div className="page-title-group">
                  <h2>الإعدادات وقاعدة البيانات والنسخ الاحتياطي</h2>
                  <p className="page-subtitle">تخصيص بيانات البلدية وحماية الأرشيف بنسخ احتياطية آمنة بصيغة SQLite</p>
                </div>
              </div>

              <div className="form-grid" style={{ alignItems: 'start' }}>
                <div className="panel">
                  <div className="panel-header">
                    <h3 className="panel-title">
                      <Database size={17} /> قاعدة البيانات والنسخ الاحتياطي
                    </h3>
                  </div>
                  <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ background: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', borderRadius: 10, padding: 14, fontSize: 12.5 }}>
                      <div style={{ marginBottom: 6 }}>
                        <strong>موقع الملف:</strong>{' '}
                        <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                          {data.dbInfo?.path}
                        </span>
                      </div>
                      <div style={{ marginBottom: 6 }}>
                        <strong>حجم قاعدة البيانات:</strong>{' '}
                        <span className="mono">{formatBytes(data.dbInfo?.sizeBytes)}</span>
                      </div>
                      <div>
                        <strong>آخر نسخة احتياطية يدوية:</strong>{' '}
                        {data.settings?.last_backup_at ? formatDateAr(data.settings.last_backup_at) : 'لم يتم أخذ نسخة بعد'}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-primary" onClick={handleBackup}>
                        <Download size={16} /> حفظ نسخة احتياطية (.sqlite)
                      </button>
                      <button type="button" className="btn btn-secondary" onClick={handleRestore} disabled={!isDesktop}>
                        <Upload size={16} /> استعادة نسخة سابقة
                      </button>
                      {isDesktop && (
                        <button type="button" className="btn btn-secondary" onClick={() => api.revealDatabaseFolder()}>
                          <HardDrive size={16} /> فتح مجلد قاعدة البيانات
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="panel">
                  <div className="panel-header">
                    <h3 className="panel-title">بيانات البلدية (تظهر في بطاقات الطباعة)</h3>
                  </div>
                  <div className="panel-body">
                    <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div className="form-group">
                        <label className="form-label">اسم البلدية</label>
                        <input
                          className="form-input"
                          value={settingsForm.municipality_name}
                          onChange={(e) => setSettingsForm({ ...settingsForm, municipality_name: e.target.value })}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">الولاية</label>
                        <input
                          className="form-input"
                          value={settingsForm.wilaya}
                          onChange={(e) => setSettingsForm({ ...settingsForm, wilaya: e.target.value })}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">رئيس / مسؤول مصلحة الأرشيف</label>
                        <input
                          className="form-input"
                          value={settingsForm.archive_director}
                          onChange={(e) => setSettingsForm({ ...settingsForm, archive_director: e.target.value })}
                        />
                      </div>
                      <div>
                        <button type="submit" className="btn btn-primary">
                          <Save size={15} /> حفظ الإعدادات
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              </div>

              <div className="panel">
                <div className="panel-header">
                  <h3 className="panel-title">هيكل المصالح والتبويبات (إدارة مرنة)</h3>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setModal({ type: 'dept', initial: null })}>
                    <Plus size={14} /> إضافة مصلحة
                  </button>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>الرمز</th>
                        <th>المصلحة</th>
                        <th>عدد التبويبات</th>
                        <th>العلب</th>
                        <th>الملفات</th>
                        <th>إجراءات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.departments.map((d) => (
                        <tr key={d.id}>
                          <td>
                            <span className="code-tag" style={{ color: '#fff', background: d.color || '#0f5c4d' }}>
                              {d.code}
                            </span>
                          </td>
                          <td>
                            <strong>{d.name}</strong>
                          </td>
                          <td className="mono">{d.tab_count}</td>
                          <td className="mono">{d.box_count}</td>
                          <td className="mono">{d.file_count}</td>
                          <td>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => setModal({ type: 'tab', initial: null, departmentId: d.id })}
                              >
                                <Plus size={13} /> تبويب
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon btn-sm"
                                onClick={() => setModal({ type: 'dept', initial: d })}
                                title="تعديل المصلحة"
                              >
                                <Edit3 size={14} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon btn-sm"
                                style={{ color: 'var(--tone-rose-fg)' }}
                                onClick={() => setModal({ type: 'confirmDeleteDept', item: d })}
                                title="حذف المصلحة"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      {/* ==================== MODALS ==================== */}
      {modal?.type === 'dept' && (
        <DepartmentModal
          initial={modal.initial}
          onClose={() => setModal(null)}
          onSave={async (form) => {
            if (modal.initial?.id) {
              const next = await api.updateDepartment(modal.initial.id, form);
              applyState(next);
              notify('تم تحديث بيانات المصلحة بنجاح');
            } else {
              const res = await api.createDepartment(form);
              applyState(res.state);
              openDepartment(res.id);
              notify('تم إنشاء المصلحة الجديدة بنجاح');
            }
            setModal(null);
          }}
        />
      )}

      {modal?.type === 'tab' && (
        <TabModal
          initial={modal.initial}
          departmentId={modal.departmentId}
          departments={data.departments}
          onClose={() => setModal(null)}
          onSave={async (form) => {
            if (modal.initial?.id) {
              const next = await api.updateTab(modal.initial.id, form);
              applyState(next);
              notify('تم تعديل التبويب بنجاح');
            } else {
              const res = await api.createTab(form);
              applyState(res.state);
              notify('تمت إضافة التبويب بنجاح');
            }
            setModal(null);
          }}
        />
      )}

      {modal?.type === 'shelf' && (
        <ShelfModal
          initial={modal.initial}
          departments={data.departments}
          onClose={() => setModal(null)}
          onSave={async (form) => {
            if (modal.initial?.id) {
              const next = await api.updateShelf(modal.initial.id, form);
              applyState(next);
              notify('تم تعديل الرف بنجاح');
            } else {
              const res = await api.createShelf(form);
              applyState(res.state);
              notify('تمت إضافة الرف بنجاح');
            }
            setModal(null);
          }}
        />
      )}

      {modal?.type === 'box' && (
        <BoxModal
          initial={modal.initial}
          defaultDeptId={modal.defaultDeptId}
          departments={data.departments}
          tabs={data.tabs}
          shelves={data.shelves}
          boxes={data.boxes}
          onClose={() => setModal(null)}
          onSave={async (form) => {
            if (modal.initial?.id) {
              const next = await api.updateBox(modal.initial.id, form);
              applyState(next);
              notify('تم تعديل علبة الأرشيف بنجاح');
            } else {
              const res = await api.createBox(form);
              applyState(res.state);
              notify('تم إنشاء العلبة بنجاح');
            }
            setModal(null);
          }}
        />
      )}

      {modal?.type === 'file' && (
        <FileModal
          initial={modal.initial}
          defaultDeptId={modal.defaultDeptId}
          defaultTabId={modal.defaultTabId}
          departments={data.departments}
          tabs={data.tabs}
          boxes={data.boxes}
          files={data.files}
          onClose={() => setModal(null)}
          onSave={async (form) => {
            if (modal.initial?.id) {
              const next = await api.updateFile(modal.initial.id, form);
              applyState(next);
              notify('تم تحديث بيانات الملف بنجاح');
            } else {
              const res = await api.createFile(form);
              applyState(res.state);
              notify('تم حفظ وأرشفة الملف بنجاح');
            }
            setModal(null);
          }}
        />
      )}

      {modal?.type === 'boxLabel' && (
        <BoxLabelModal
          box={modal.box}
          settings={data.settings}
          onPrint={() => api.printPage()}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.type === 'importExcel' && (
        <ImportExcelModal
          defaultDeptId={modal.defaultDeptId}
          departments={data.departments}
          tabs={data.tabs}
          onClose={() => setModal(null)}
          onImport={async (payload) => {
            const res = await api.bulkImportFiles(payload);
            applyState(res.state);
            const s = res.summary;
            setModal(null);
            notify(
              `تم استيراد ${s.imported} ملف (تبويبات جديدة: ${s.createdTabs} • علب جديدة: ${s.createdBoxes} • رفوف جديدة: ${s.createdShelves}${s.skipped ? ` • متخطى: ${s.skipped}` : ''})`
            );
            openDepartment(payload.department_id);
          }}
        />
      )}

      {modal?.type === 'confirmDeleteFile' && (
        <ConfirmModal
          title="حذف الملف من الأرشيف"
          message={`هل أنت متأكد من حذف الملف "${modal.item.file_number} — ${modal.item.title}"؟ لا يمكن التراجع عن هذا الإجراء.`}
          onClose={() => setModal(null)}
          onConfirm={async () => {
            const next = await api.deleteFile(modal.item.id);
            applyState(next);
            setModal(null);
            notify('تم حذف الملف');
          }}
        />
      )}

      {modal?.type === 'confirmDeleteBox' && (
        <ConfirmModal
          title="حذف علبة الأرشيف"
          message={`هل أنت متأكد من حذف العلبة "${modal.item.box_code} — ${modal.item.label}"؟ ستبقى الملفات محفوظة ولكن بدون علبة مرتبطة.`}
          onClose={() => setModal(null)}
          onConfirm={async () => {
            const next = await api.deleteBox(modal.item.id);
            applyState(next);
            setModal(null);
            notify('تم حذف العلبة');
          }}
        />
      )}

      {modal?.type === 'confirmDeleteShelf' && (
        <ConfirmModal
          title="حذف الرف / الخزانة"
          message={`هل أنت متأكد من حذف الرف "${modal.item.code}"؟ ستبقى العلب محفوظة ولكن غير مرتبطة برف.`}
          onClose={() => setModal(null)}
          onConfirm={async () => {
            const next = await api.deleteShelf(modal.item.id);
            applyState(next);
            setModal(null);
            notify('تم حذف الرف');
          }}
        />
      )}

      {modal?.type === 'confirmDeleteTab' && (
        <ConfirmModal
          title="حذف التبويب"
          message={`هل أنت متأكد من حذف التبويب "${modal.item.name}"؟ لن يتم حذف الملفات بل ستصبح بدون تبويب محدد.`}
          onClose={() => setModal(null)}
          onConfirm={async () => {
            const next = await api.deleteTab(modal.item.id);
            applyState(next);
            setActiveTabFilter('all');
            setModal(null);
            notify('تم حذف التبويب');
          }}
        />
      )}

      {modal?.type === 'confirmDeleteDept' && (
        <ConfirmModal
          title="حذف المصلحة بالكامل"
          message={`تحذير: حذف المصلحة "${modal.item.name}" سيؤدي إلى حذف جميع التبويبات والعلب والملفات التابعة لها نهائياً. يُنصح بأخذ نسخة احتياطية أولاً.`}
          onClose={() => setModal(null)}
          onConfirm={async () => {
            const next = await api.deleteDepartment(modal.item.id);
            applyState(next);
            if (activeDeptId === modal.item.id) setActiveView('dashboard');
            setModal(null);
            notify('تم حذف المصلحة');
          }}
        />
      )}

      {/* ---------- Toasts ---------- */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type === 'error' ? 'error' : ''}`}>
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}

function FilesTable({ files, showDept, onEdit, onDelete, emptyAction }) {
  if (!files.length) {
    return (
      <div className="empty-state">
        <FileText size={40} />
        <h4>لا توجد ملفات مطابقة</h4>
        <p>يمكنك إضافة ملف جديد أو تغيير معايير البحث والتصفية.</p>
        {emptyAction && (
          <button type="button" className="btn btn-primary btn-sm" onClick={emptyAction}>
            <Plus size={14} /> أرشفة أول ملف هنا
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>رقم الملف</th>
            <th>موضوع الملف / صاحب الملف</th>
            {showDept && <th>المصلحة</th>}
            <th>التبويب</th>
            <th>الموقع الفعلي (الرف ▸ العلبة)</th>
            <th>السنة</th>
            <th>الحالة</th>
            <th>إجراءات</th>
          </tr>
        </thead>
        <tbody>
          {files.map((f) => {
            const st = FILE_STATUS_MAP[f.status] || { label: f.status, tone: 'slate' };
            return (
              <tr key={f.id}>
                <td>
                  <span className="code-tag">{f.file_number}</span>
                </td>
                <td>
                  <div className="file-title-cell">{f.title}</div>
                  <div className="file-sub-cell">
                    {f.concerned_party || '—'}
                    {f.borrowed_by ? ` • مُعار إلى: ${f.borrowed_by}` : ''}
                  </div>
                </td>
                {showDept && (
                  <td>
                    <span className="badge badge-slate">
                      <span className="dept-dot" style={{ background: f.department_color || '#0f5c4d', width: 7, height: 7 }} />
                      {f.department_name}
                    </span>
                  </td>
                )}
                <td>{f.tab_name || '—'}</td>
                <td>
                  <div className="location-pill">
                    <MapPin size={12} />
                    {f.shelf_code ? <span className="mono">{f.shelf_code}</span> : 'بلا رف'}
                    <span>▸</span>
                    {f.box_code ? <span className="mono">{f.box_code}</span> : 'بلا علبة'}
                  </div>
                </td>
                <td className="mono">{f.year || '—'}</td>
                <td>
                  <span className={`badge badge-${st.tone}`}>{st.label}</span>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon btn-sm"
                      title="تعديل الملف"
                      onClick={() => onEdit(f)}
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon btn-sm"
                      style={{ color: 'var(--tone-rose-fg)' }}
                      title="حذف الملف"
                      onClick={() => onDelete(f)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function BoxesGrid({ boxes, onEdit, onDelete, onPrintLabel, onOpenBoxFiles }) {
  if (!boxes.length) {
    return (
      <div className="panel">
        <div className="empty-state">
          <Box size={40} />
          <h4>لا توجد علب أرشيف بعد</h4>
          <p>أنشئ علبة جديدة واربطها بالرف المناسب لبدء حفظ الملفات بتنظيم محكم.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="storage-grid">
      {boxes.map((b) => {
        const st = BOX_STATUS_MAP[b.status] || { label: b.status, tone: 'slate' };
        const pct = Math.min(100, Math.round((b.file_count / (b.capacity || 1)) * 100));
        return (
          <div key={b.id} className="storage-card">
            <div className="storage-card-header">
              <div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className="code-tag">{b.box_code}</span>
                  <span className={`badge badge-${st.tone}`}>{st.label}</span>
                </div>
                <h3 style={{ margin: '8px 0 3px', fontSize: 15, fontWeight: 800 }}>{b.label}</h3>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {b.department_name} {b.tab_name ? `• ${b.tab_name}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 3 }}>
                <button type="button" className="btn btn-ghost btn-icon btn-sm" title="طباعة بطاقة العلبة" onClick={() => onPrintLabel(b)}>
                  <Printer size={14} />
                </button>
                <button type="button" className="btn btn-ghost btn-icon btn-sm" title="تعديل" onClick={() => onEdit(b)}>
                  <Edit3 size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon btn-sm"
                  style={{ color: 'var(--tone-rose-fg)' }}
                  title="حذف"
                  onClick={() => onDelete(b)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            <div className="location-pill" style={{ width: 'fit-content' }}>
              <MapPin size={12} />
              {b.shelf_code ? `${b.shelf_room} • ${b.shelf_code} (${b.shelf_cabinet} ${b.shelf_level})` : 'غير موضوعة على رف'}
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5, color: 'var(--text-secondary)' }}>
                <span>السنوات: <strong className="mono">{b.year_from || '—'}{b.year_to && b.year_to !== b.year_from ? `-${b.year_to}` : ''}</strong></span>
                <strong className="mono">
                  {b.file_count} / {b.capacity} ملف
                </strong>
              </div>
              <div className="progress-track">
                <div
                  className={`progress-fill ${pct >= 100 ? 'full' : pct >= 80 ? 'warn' : ''}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            <div>
              <button type="button" className="btn btn-secondary btn-sm" style={{ width: '100%' }} onClick={() => onOpenBoxFiles(b)}>
                <FolderOpen size={14} /> عرض ملفات العلبة ({b.file_count})
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
