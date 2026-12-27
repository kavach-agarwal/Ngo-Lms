import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import './CoordinatorDashboard.css';
import logo from '../assets/logo2.png';

const MONTHS = [
  { value: 1,  name: 'January'   },
  { value: 2,  name: 'February'  },
  { value: 3,  name: 'March'     },
  { value: 4,  name: 'April'     },
  { value: 5,  name: 'May'       },
  { value: 6,  name: 'June'      },
  { value: 7,  name: 'July'      },
  { value: 8,  name: 'August'    },
  { value: 9,  name: 'September' },
  { value: 10, name: 'October'   },
  { value: 11, name: 'November'  },
  { value: 12, name: 'December'  },
];

// Hardcoded dropdown — must match the DB CHECK constraint on materials.language
const LANGUAGES = [
  { value: 'English', name: 'English' },
  { value: 'Hindi',   name: 'Hindi'   },
];

// ── Edge Function utility ─────────────────────────────────────────────────────
async function invokeEF(fnName, body) {
  const { data, error } = await supabase.functions.invoke(fnName, { body });
  if (error) {
    let msg = error.message || 'Request failed.';
    try {
      if (error.context) {
        const parsed = await error.context.json();
        if (parsed?.error) msg = parsed.error;
      }
    } catch {
      // fall back to error.message already captured above
    }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export default function CoordinatorDashboard() {
  const [categories, setCategories] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [approvedCategories, setApprovedCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');

  const today = new Date();
  const currentYearValue = today.getFullYear();
  const currentMonthValue = today.getMonth() + 1;
  const launchYear = 2026;
  const futureYears = 5; // how many years ahead content can be uploaded
  const availableYears = [];
  for (let y = launchYear; y <= Math.max(launchYear, currentYearValue) + futureYears; y++) {
    availableYears.push(y);
  }

  const [selectedYear, setSelectedYear] = useState(Math.max(2026, currentYearValue));
  const [selectedMonth, setSelectedMonth] = useState(currentMonthValue);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [weeksData, setWeeksData] = useState([]);
  const [isFetchingWorkspace, setIsFetchingWorkspace] = useState(false);

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [targetWeek, setTargetWeek] = useState(null);
  const [targetWeekDate, setTargetWeekDate] = useState('');
  const [customFileName, setCustomFileName] = useState('');
  const [topicsInput, setTopicsInput] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedLanguage, setSelectedLanguage] = useState('English');
  const [isUploading, setIsUploading] = useState(false);
  const [coordinatorEmail, setCoordinatorEmail] = useState('');

  const navigate = useNavigate();

  /* ── init ── */
  useEffect(() => {
    let isMounted = true;
    async function initializeDashboardData() {
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError) console.warn('Auth check context:', authError.message);
        
        let email = '';
        if (isMounted && authData?.user?.email) {
          email = authData.user.email;
          setCoordinatorEmail(email);
        } else if (isMounted) {
          console.warn('No authenticated user session found.');
          setCoordinatorEmail('');
        }

        // Fetch ALL available categories for the dropdown
        const { data: catData, error: catError } = await supabase
          .from('category_subjects')
          .select('category');
        if (catError) {
          console.error('Supabase categories fetch error:', catError.message);
          return;
        }
        if (isMounted && catData) {
          const distinctCategories = [...new Set(catData.map((item) => item.category))];
          setCategories(distinctCategories);
        }

        // Fetch APPROVED categories for this specific coordinator
        if (email && isMounted) {
          const { data: approvedData, error: approvedError } = await supabase
            .from('coordinator_category')
            .select('category')
            .eq('email_id', email);
          
          if (!approvedError && approvedData) {
            const distinctApproved = [...new Set(approvedData.map((item) => item.category))];
            setApprovedCategories(distinctApproved);
          }
        }

      } catch (err) {
        console.error('Initialization error:', err.message);
      }
    }
    initializeDashboardData();
    return () => { isMounted = false; };
  }, []);

  /* ── handlers ── */
  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  const handleCategoryChange = async (e) => {
    const targetCategory = e.target.value;
    setSelectedCategory(targetCategory);
    setSelectedSubject('');
    setIsDataLoaded(false);
    setWeeksData([]);
    if (!targetCategory) { setSubjects([]); return; }
    try {
      const { data, error } = await supabase
        .from('category_subjects')
        .select('subjects')
        .eq('category', targetCategory);
      if (error) { console.error('Supabase subjects fetch error:', error.message); return; }
      setSubjects(data.map((item) => item.subjects));
    } catch (err) {
      console.error('Error fetching subjects:', err.message);
    }
  };

  const resetWorkspace = () => {
    setIsDataLoaded(false);
    setWeeksData([]);
  };

  // ── Week generator: Monday → Sunday weeks, calendar-aligned ─────────────────
  const generateMonthWeeks = (year, month) => {
    const weeks = [];
    const daysInMonth = new Date(year, month, 0).getDate();
    let currentDay = 1;
    const firstDayDow = new Date(year, month - 1, 1).getDay(); // 0=Sun..6=Sat
    if (firstDayDow === 0) {
      currentDay = 2; // jump straight to Monday
    }
    let weekNum = 1;
    while (currentDay <= daysInMonth) {
      const startDay = currentDay;
      const startDow = new Date(year, month - 1, startDay).getDay(); 
      const mondayIndex = (startDow + 6) % 7; 
      const daysUntilSunday = 6 - mondayIndex;
      let endDay = startDay + daysUntilSunday;
      if (endDay > daysInMonth) endDay = daysInMonth; 

      const startDateStr = `${year}-${String(month).padStart(2, '0')}-${String(startDay).padStart(2, '0')}`;
      const endDateStr   = `${year}-${String(month).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`;
      const startLabel   = new Date(year, month - 1, startDay).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const endLabel     = new Date(year, month - 1, endDay).toLocaleDateString('en-GB',   { day: '2-digit', month: 'short', year: 'numeric' });

      weeks.push({
        weekNum,
        startDate: startDateStr,
        endDate: endDateStr,
        label: `${startLabel} - ${endLabel}`,
        files: [],
      });
      currentDay = endDay + 1;
      weekNum++;
    }
    return weeks;
  };

  const handleLoadWorkspace = async (e) => {
    e.preventDefault();
    if (!selectedCategory || !selectedSubject) return;
    setIsFetchingWorkspace(true);
    try {
      const baseWeeks = generateMonthWeeks(selectedYear, selectedMonth);
      if (baseWeeks.length === 0) {
        setWeeksData([]);
        setIsDataLoaded(true);
        return;
      }
      const monthStartStr = baseWeeks[0].startDate;
      const monthEndStr   = baseWeeks[baseWeeks.length - 1].endDate;
      const { data: materialsData, error: materialsError } = await supabase
        .from('materials')
        .select('*')
        .eq('category', selectedCategory)
        .eq('subject', selectedSubject)
        .gte('input_date', monthStartStr)
        .lte('input_date', monthEndStr);
      if (materialsError) {
        console.error('Supabase materials fetch error:', materialsError.message);
        alert(`Failed to load materials: ${materialsError.message}`);
        return;
      }
      if (materialsData && materialsData.length > 0) {
        const filePaths = materialsData.map((m) => m.file_path);
        const { data: topicsData, error: topicsError } = await supabase
          .from('material_topics')
          .select('*')
          .in('file_path', filePaths);
        if (topicsError) {
          console.error('Supabase topics fetch error:', topicsError.message);
          alert(`Failed to load topics: ${topicsError.message}`);
          return;
        }
        const topicsMap = {};
        topicsData.forEach((t) => {
          if (!topicsMap[t.file_path]) topicsMap[t.file_path] = [];
          topicsMap[t.file_path].push(t.topic);
        });
        materialsData.forEach((item) => {
          if (!item.input_date) return;
          const dateOnly = item.input_date.split('T')[0];
          const matchingWeek = baseWeeks.find(
            (wk) => dateOnly >= wk.startDate && dateOnly <= wk.endDate
          );
          if (matchingWeek) {
            matchingWeek.files.push({
              file_path:  item.file_path,
              file_name:  item.file_name,
              file_type:  item.file_type,
              input_date: item.input_date,
              language:   item.language,
              topics:     topicsMap[item.file_path] || [],
            });
          }
        });
      }
      setWeeksData(baseWeeks);
      setIsDataLoaded(true);
    } catch (err) {
      console.error('Error constructing workspace:', err.message);
      alert('An error occurred while loading the workspace.');
    } finally {
      setIsFetchingWorkspace(false);
    }
  };

  // ── DELETE SINGLE FILE via Edge Function ────────────────────────────────────
  const handleDeleteFile = async (filePath, weekNum) => {
    if (!window.confirm('Are you sure you want to delete this file and all its associated topics?')) return;
    try {
      const result = await invokeEF('delete-material', { filePaths: [filePath] });
      if (result.failed?.length > 0) {
        alert('Error eliminating file asset cleanly: Deletion failed. Please try again or contact support.');
        return;
      }
      setWeeksData((prevWeeks) =>
        prevWeeks.map((wk) =>
          wk.weekNum === weekNum
            ? { ...wk, files: wk.files.filter((f) => f.file_path !== filePath) }
            : wk
        )
      );
    } catch (err) {
      alert(`Error eliminating file asset cleanly: ${err.message}`);
    }
  };

  // ── DELETE ENTIRE WEEK via Edge Function ────────────────────────────────────
  const handleDeleteWeek = async (weekNum) => {
    if (!window.confirm(`Are you sure you want to completely clear the contents of Week ${weekNum}? The structure will remain empty.`)) return;
    const targetWeekData = weeksData.find((w) => w.weekNum === weekNum);
    if (!targetWeekData || targetWeekData.files.length === 0) return;
    try {
      const filePathsToClear = targetWeekData.files.map((f) => f.file_path);
      if (filePathsToClear.length > 0) {
        const result = await invokeEF('delete-material', { filePaths: filePathsToClear });
        if (result.failed?.length > 0) {
          const deletedSet = new Set(result.deleted ?? []);
          setWeeksData((prev) =>
            prev.map((w) =>
              w.weekNum === weekNum
                ? { ...w, files: w.files.filter((f) => !deletedSet.has(f.file_path)) }
                : w
            )
          );
          alert(`Error eliminating matching week index context: ${result.failed.length} file(s) could not be deleted. Partial clear applied. Please retry for remaining files.`);
          return;
        }
      }
      setWeeksData((prev) => prev.map((w) => (w.weekNum === weekNum ? { ...w, files: [] } : w)));
    } catch (err) {
      alert(`Error eliminating matching week index context: ${err.message}`);
    }
  };

  const triggerFileUploadContext = (weekNum, startDate) => {
    setTargetWeek(weekNum);
    setTargetWeekDate(startDate);
    setCustomFileName('');
    setTopicsInput('');
    setSelectedFile(null);
    setSelectedLanguage('English');
    setShowUploadModal(true);
  };

  // ── UPLOAD via Edge Function ────────────────────────────────────────────────
  const handleUploadExecution = async (e) => {
    e.preventDefault();
    if (!selectedFile || !customFileName.trim()) {
      alert('Please select a file and specify a valid custom display label.');
      return;
    }
    if (!coordinatorEmail) {
      alert('Session context missing. Please refresh and log in again.');
      return;
    }
    if (!selectedLanguage) {
      alert('Please select a language for this material.');
      return;
    }
    const topicsCheck = topicsInput
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter((val, idx, self) => val !== '' && self.indexOf(val) === idx);
    if (topicsCheck.length === 0) {
      alert('Please enter at least one topic for this material.');
      return;
    }
    setIsUploading(true);
    try {
      const form = new FormData();
      form.append('file',          selectedFile);
      form.append('displayName',   customFileName.trim());
      form.append('topics',        topicsInput.trim());
      form.append('category',      selectedCategory);
      form.append('subject',       selectedSubject);
      form.append('weekStartDate', targetWeekDate);
      form.append('language',      selectedLanguage);
      const result = await invokeEF('upload-material', form);
      setWeeksData((prevWeeks) =>
        prevWeeks.map((w) =>
          w.weekNum === targetWeek
            ? {
                ...w,
                files: [
                  ...w.files,
                  {
                    file_path:  result.file_path,
                    file_name:  result.file_name,
                    file_type:  result.file_type,
                    input_date: result.input_date,
                    language:   result.language,
                    topics:     result.topics || [],
                  },
                ],
              }
            : w
        )
      );
      setShowUploadModal(false);
      setCustomFileName('');
      setTopicsInput('');
      setSelectedFile(null);
      setSelectedLanguage('English');
    } catch (err) {
      alert(`Critical upload error: ${err.message}`);
    } finally {
      setIsUploading(false);
    }
  };

  /* ── derived stats ── */
  const totalFiles       = weeksData.reduce((sum, wk) => sum + wk.files.length, 0);
  const weeksWithContent = weeksData.filter((wk) => wk.files.length > 0).length;
  const emptyWeeks       = weeksData.length - weeksWithContent;

  /* ── Permissions Enforcer ── */
  // Checks if the loaded category is explicitly assigned to this coordinator
  const canEdit = selectedCategory && approvedCategories.includes(selectedCategory);

  /* ── Marquee Generator ── */
  const displayCategories = approvedCategories.length > 0 
    ? approvedCategories 
    : ['AWAITING CATEGORY ASSIGNMENT'];
  // Create a robust array to ensure the screen is fully filled for the continuous loop
  const marqueeItems = Array.from({ length: 30 }, (_, i) => displayCategories[i % displayCategories.length]);

  /* ══════════════════════════════════════
      RENDER
  ══════════════════════════════════════ */
  return (
    <div className="cd-root">

      {/* ── Header ── */}
      <header className="cd-header">
        <div className="cd-logo">
          <div className="cd-logomark">
            <img src={logo} alt="Parichay Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <div>
            <span className="cd-brand">Parichay</span>
            <span className="cd-brand-sub">Ek Pehchaan Welfare Foundation — Coordinator Workspace</span>
          </div>
        </div>
        <div className="cd-header-right">
          {coordinatorEmail && (
            <span className="cd-session-pill">
              <span className="cd-session-dot" />
              <span>{coordinatorEmail}</span>
            </span>
          )}
          <button className="cd-switch-btn switch-dashboard-btn" onClick={() => navigate('/user', { state: { fromCoordinator: true } })}>
            Switch to Teacher Dashboard
          </button>
          <button className="cd-logout-btn" onClick={handleLogout}>Log Out</button>
        </div>
      </header>

      {/* ── Assigned Categories Marquee ── */}
      <div className="cd-marquee-container">
        <div className="cd-marquee-wrapper">
          <div className="cd-marquee-text">
            {marqueeItems.map((cat, i) => (
              <span key={`mq1-${i}`} className="cd-marquee-item">
                <span className="cd-marquee-dot">●</span> {cat}
              </span>
            ))}
          </div>
          <div className="cd-marquee-text" aria-hidden="true">
            {marqueeItems.map((cat, i) => (
              <span key={`mq2-${i}`} className="cd-marquee-item">
                <span className="cd-marquee-dot">●</span> {cat}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ── Main ── */}
      <main className="cd-main">

        {/* Config Panel */}
        <div className="cd-panel">
          <div className="cd-panel-head">
            <div className="cd-panel-title">Load Workspace</div>
            <div className="cd-panel-sub">Pick a category, subject and month to view weekly materials.</div>
          </div>
          <form onSubmit={handleLoadWorkspace}>
            <div className="cd-form-grid">
              <div>
                <label className="cd-field-label">Category</label>
                <select
                  className="cd-select"
                  value={selectedCategory}
                  onChange={handleCategoryChange}
                  required
                >
                  <option value="">Select category</option>
                  {categories.map((cat, i) => (
                    <option key={i} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="cd-field-label">Subject</label>
                <select
                  className="cd-select"
                  value={selectedSubject}
                  onChange={(e) => { setSelectedSubject(e.target.value); resetWorkspace(); }}
                  disabled={!selectedCategory}
                  required
                >
                  <option value="">Select subject</option>
                  {subjects.map((sub, i) => (
                    <option key={i} value={sub}>{sub}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="cd-field-label">Academic Year</label>
                <select
                  className="cd-select"
                  value={selectedYear}
                  onChange={(e) => {
                    const newYear = parseInt(e.target.value);
                    setSelectedYear(newYear);
                    resetWorkspace();
                  }}
                  required
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>{yr}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="cd-field-label">Month</label>
                <select
                  className="cd-select"
                  value={selectedMonth}
                  onChange={(e) => { setSelectedMonth(parseInt(e.target.value)); resetWorkspace(); }}
                  required
                >
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>{m.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="cd-panel-foot">
              <button
                type="submit"
                className="cd-btn-primary"
                disabled={!selectedSubject || isFetchingWorkspace}
              >
                {isFetchingWorkspace ? 'Loading...' : 'Load Course Weeks'}
              </button>
            </div>
          </form>
        </div>

        {/* Read-Only Warning Banner */}
        {isDataLoaded && !canEdit && (
          <div className="cd-readonly-banner cd-fade">
            <span className="cd-stat-icon">🔒</span>
            <span>You are in <strong>Read-Only Mode</strong>. You can view materials but cannot upload or delete them because this category is not assigned to you.</span>
          </div>
        )}

        {/* Stats Row */}
        {isDataLoaded && (
          <div className="cd-stats-grid cd-fade">
            <div className="cd-stat-card cd-stat--teal">
              <div className="cd-stat-left">
                <div className="cd-stat-num">{weeksData.length}</div>
                <div className="cd-stat-label">Weeks Loaded</div>
              </div>
              <span className="cd-stat-icon"></span>
            </div>
            <div className="cd-stat-card cd-stat--sky">
              <div className="cd-stat-left">
                <div className="cd-stat-num">{totalFiles}</div>
                <div className="cd-stat-label">Total Files</div>
              </div>
              <span className="cd-stat-icon"></span>
            </div>
            <div className="cd-stat-card cd-stat--amber">
              <div className="cd-stat-left">
                <div className="cd-stat-num">{weeksWithContent}</div>
                <div className="cd-stat-label">Weeks With Content</div>
              </div>
              <span className="cd-stat-icon"></span>
            </div>
            <div className="cd-stat-card cd-stat--coral">
              <div className="cd-stat-left">
                <div className="cd-stat-num">{emptyWeeks}</div>
                <div className="cd-stat-label">Empty Weeks</div>
              </div>
              <span className="cd-stat-icon"></span>
            </div>
          </div>
        )}

        {/* Week Cards */}
        {isDataLoaded && (
          <div className="cd-fade">
            <div className="cd-section-title">
              Course Materials — {MONTHS.find((m) => m.value === selectedMonth)?.name} {selectedYear}
            </div>

            {weeksData.length === 0 ? (
              <div className="cd-empty-state">
                No weeks found for this period.
              </div>
            ) : (
              weeksData.map((wk) => (
                <div key={wk.weekNum} className="cd-week-card">
                  <div className="cd-week-head">
                    <div className="cd-week-title">
                      <span className="cd-week-dot" />
                      Week {wk.weekNum}
                      <span className="cd-week-range">{wk.label}</span>
                    </div>
                    {canEdit && (
                      <div className="cd-week-actions">
                        <button
                          type="button"
                          className="cd-btn-add"
                          onClick={() => triggerFileUploadContext(wk.weekNum, wk.startDate)}
                        >
                          + Add File
                        </button>
                        <button
                          type="button"
                          className="cd-btn-clear"
                          onClick={() => handleDeleteWeek(wk.weekNum)}
                        >
                          Clear Week
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="cd-week-body">
                    {wk.files.length === 0 ? (
                      <div className="cd-empty-week">
                        No materials uploaded for this week yet. {canEdit && 'Use "+ Add File" to attach the first resource.'}
                      </div>
                    ) : (
                      <div className="cd-table-wrap">
                        <table className="cd-table">
                          <thead>
                            <tr>
                              <th>Material</th>
                              <th>Type</th>
                              <th>Language</th>
                              <th>Topics</th>
                              {canEdit && <th>Actions</th>}
                            </tr>
                          </thead>
                          <tbody>
                            {wk.files.map((file) => (
                              <tr key={file.file_path}>
                                <td>
                                  <div className="cd-file-cell">
                                    <span className="cd-file-avatar">
                                      {(file.file_type || 'F').slice(0, 3)}
                                    </span>
                                    <span className="cd-file-name">{file.file_name}</span>
                                  </div>
                                </td>
                                <td>
                                  <span className="cd-type-badge">{file.file_type || 'file'}</span>
                                </td>
                                <td>
                                  <span className="cd-type-badge">{file.language || '—'}</span>
                                </td>
                                <td>
                                  {file.topics && file.topics.length > 0 ? (
                                    <div className="cd-topics-wrap">
                                      {file.topics.map((t, i) => (
                                        <span key={i} className="cd-topic-chip">{t}</span>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="cd-no-topics">No topics</span>
                                  )}
                                </td>
                                {canEdit && (
                                  <td>
                                    <button
                                      type="button"
                                      className="cd-btn-remove"
                                      onClick={() => handleDeleteFile(file.file_path, wk.weekNum)}
                                    >
                                      Remove
                                    </button>
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      {/* ── Upload Modal ── */}
      {showUploadModal && canEdit && (
        <div className="cd-overlay">
          <div className="cd-modal">
            <div className="cd-modal-header">
              <h3>Add Material — Week {targetWeek}</h3>
              <button
                type="button"
                className="cd-modal-close"
                onClick={() => setShowUploadModal(false)}
                disabled={isUploading}
              >
                ×
              </button>
            </div>
            <form onSubmit={handleUploadExecution}>
              <div className="cd-field">
                <label className="cd-field-label">Select File</label>
                <input
                  type="file"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    setSelectedFile(file);
                    if (file && !customFileName) {
                      const nameParts = file.name.split('.');
                      const defaultName = nameParts.length > 1
                        ? nameParts.slice(0, -1).join('.')
                        : file.name;
                      setCustomFileName(defaultName);
                    }
                  }}
                  required
                />
              </div>
              <div className="cd-field">
                <label className="cd-field-label">Display Name</label>
                <input
                  type="text"
                  placeholder="e.g. Week 1 Notes"
                  value={customFileName}
                  onChange={(e) => setCustomFileName(e.target.value)}
                  required
                />
              </div>
              <div className="cd-field">
                <label className="cd-field-label">Language</label>
                <select
                  className="cd-select"
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                  required
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.value} value={lang.value}>{lang.name}</option>
                  ))}
                </select>
              </div>
              <div className="cd-field">
                <label className="cd-field-label">Topics</label>
                <input
                  type="text"
                  placeholder="e.g. arrays, sorting, dynamic programming"
                  value={topicsInput}
                  onChange={(e) => setTopicsInput(e.target.value)}
                />
                <span className="cd-hint">Separate keywords with commas. At least one topic is required.</span>
              </div>
              <div className="cd-modal-btns">
                <button
                  type="button"
                  className="cd-modal-cancel"
                  onClick={() => setShowUploadModal(false)}
                  disabled={isUploading}
                >
                  Cancel
                </button>
                <button type="submit" className="cd-modal-save" disabled={isUploading}>
                  {isUploading ? (
                    <>
                      <span className="cd-spinner-sm" />
                      Saving...
                    </>
                  ) : (
                    'Save Material'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}