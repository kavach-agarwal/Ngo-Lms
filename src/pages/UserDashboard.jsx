import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../supabase';
import './TeacherDashboard.css';
import logo from '../assets/logo2.png';

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

// Hardcoded dropdown — must match the DB CHECK constraint on materials.language
const LANGUAGES = [
  { value: 'English', name: 'English' },
  { value: 'Hindi',    name: 'Hindi'   },
];

// ── Week generator: Monday → Sunday weeks, calendar-aligned ─────────────────
// Identical logic to CoordinatorDashboard.jsx — kept in sync so week numbers
// for the same date always match across both dashboards.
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

    weeks.push({
      weekNum,
      startDate: startDateStr,
      endDate: endDateStr,
    });
    currentDay = endDay + 1;
    weekNum++;
  }
  return weeks;
};

// Given a 'YYYY-MM-DD' date, returns which Mon-Sun week of its own month it falls in
// (same rule the Coordinator dashboard uses to build its week cards).
const getWeekNumberForDate = (dateOnly) => {
  const [y, m] = dateOnly.split('-').map(Number);
  const weeks = generateMonthWeeks(y, m);
  const match = weeks.find((wk) => dateOnly >= wk.startDate && dateOnly <= wk.endDate);
  return match ? match.weekNum : null;
};

export default function TeacherDashboard() {
  const [activeTab, setActiveTab] = useState('search');
  const [categories, setCategories] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState('');
  const [downloadingPath, setDownloadingPath] = useState(null);

  // Search tab state
  const [sLanguage, setSLanguage] = useState('');
  const [sCategory, setSCategory] = useState('');
  const [sSubject, setSSubject] = useState('');
  const [sTopic, setSTopic] = useState('');
  const [sYear, setSYear] = useState('');
  const [sMonth, setSMonth] = useState('');
  const [sSubjectsList, setSSubjectsList] = useState([]);
  const [sTopicsList, setSTopicsList] = useState([]);
  const [sYearsList, setSYearsList] = useState([]);
  const [sMonthsList, setSMonthsList] = useState([]);

  // Browse tab state
  const [bLanguage, setBLanguage] = useState('');
  const [bCategory, setBCategory] = useState('');
  const [bSubject, setBSubject] = useState('');
  const [bYear, setBYear] = useState('');
  const [bMonth, setBMonth] = useState('');
  const [bSubjectsList, setBSubjectsList] = useState([]);
  const [bYearsList, setBYearsList] = useState([]);
  const [bMonthsList, setBMonthsList] = useState([]);

  const navigate = useNavigate();
  const location = useLocation();
  // Only show "Back to Coordinator" if the coordinator navigated here via the switch button
  const fromCoordinator = location.state?.fromCoordinator === true;

  useEffect(() => {
    let isMounted = true;
    async function fetchCategories() {
      try {
        const { data, error } = await supabase.from('category_subjects').select('category');
        if (error) throw error;
        if (isMounted && data) {
          const distinctCategories = [...new Set(data.map(item => item.category))];
          setCategories(distinctCategories);
        }
      } catch (err) {
        console.error('Error fetching categories:', err.message);
      }
    }
    fetchCategories();
    return () => { isMounted = false; };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    setSearchResults([]);
    setSearchMessage('');
  };

  // ─── Search Tab Handlers ────────────────────────────────────────────────────

  // NEW: Language is now the first filter. Selecting/changing it resets everything downstream.
  const handleSLanguageChange = (e) => {
    const lang = e.target.value;
    setSLanguage(lang);
    setSCategory(''); setSSubject(''); setSTopic(''); setSYear(''); setSMonth('');
    setSSubjectsList([]); setSTopicsList([]); setSYearsList([]); setSMonthsList([]);
    setSearchResults([]); setSearchMessage('');
  };

  const handleSCategoryChange = async (e) => {
    const cat = e.target.value;
    setSCategory(cat);
    setSSubject(''); setSTopic(''); setSYear(''); setSMonth('');
    setSSubjectsList([]); setSTopicsList([]); setSYearsList([]); setSMonthsList([]);
    setSearchResults([]); setSearchMessage('');
    if (!cat) return;
    try {
      const { data, error } = await supabase.from('category_subjects').select('subjects').eq('category', cat);
      if (error) throw error;
      if (data) setSSubjectsList(data.map(item => item.subjects));
    } catch (err) { console.error(err.message); }
  };

  // Fetch distinct years for Search tab. Topic is OPTIONAL here — pass null/''
  // to get years across the whole category+subject+language, or pass a topic
  // to narrow to just that topic's files. Year/Month must never require Topic.
  const fetchSearchYears = async (category, subject, language, topic) => {
    try {
      let filePaths = null;
      if (topic) {
        const { data: topData, error: topErr } = await supabase
          .from('material_topics').select('file_path').eq('topic', topic);
        if (topErr) throw topErr;
        filePaths = (topData || []).map(t => t.file_path);
        if (filePaths.length === 0) { setSYearsList([]); return; }
      }
      let query = supabase
        .from('materials')
        .select('input_date')
        .eq('category', category)
        .eq('subject', subject)
        .eq('language', language);
      if (filePaths) query = query.in('file_path', filePaths);
      const { data, error } = await query;
      if (error) throw error;
      if (data && data.length > 0) {
        const extractedYears = data
          .map(item => item.input_date ? parseInt(item.input_date.substring(0, 4), 10) : null)
          .filter(year => year !== null && year >= 2022);
        setSYearsList([...new Set(extractedYears)].sort((a, b) => a - b));
      } else {
        setSYearsList([]);
      }
    } catch (err) { console.error(err.message); }
  };

  // Same idea for months — Topic still optional.
  const fetchSearchMonths = async (category, subject, language, topic, year) => {
    try {
      let filePaths = null;
      if (topic) {
        const { data: topData, error: topErr } = await supabase
          .from('material_topics').select('file_path').eq('topic', topic);
        if (topErr) throw topErr;
        filePaths = (topData || []).map(t => t.file_path);
        if (filePaths.length === 0) { setSMonthsList([]); return; }
      }
      let query = supabase
        .from('materials')
        .select('input_date')
        .eq('category', category)
        .eq('subject', subject)
        .eq('language', language)
        .gte('input_date', `${year}-01-01`)
        .lte('input_date', `${year}-12-31`);
      if (filePaths) query = query.in('file_path', filePaths);
      const { data, error } = await query;
      if (error) throw error;
      if (data && data.length > 0) {
        const extractedMonthIndexes = data
          .map(item => item.input_date ? parseInt(item.input_date.substring(5, 7), 10) - 1 : null)
          .filter(index => index !== null);
        const distinctMonthIndexes = [...new Set(extractedMonthIndexes)].sort((a, b) => a - b);
        setSMonthsList(distinctMonthIndexes.map(index => MONTH_NAMES[index]));
      } else {
        setSMonthsList([]);
      }
    } catch (err) { console.error(err.message); }
  };

  const handleSSubjectChange = async (e) => {
    const sub = e.target.value;
    setSSubject(sub);
    setSTopic(''); setSYear(''); setSMonth('');
    setSTopicsList([]); setSYearsList([]); setSMonthsList([]);
    setSearchResults([]); setSearchMessage('');
    if (!sub) return;
    try {
      const { data: matData, error: matErr } = await supabase
        .from('materials')
        .select('file_path')
        .eq('category', sCategory)
        .eq('subject', sub)
        .eq('language', sLanguage);
      if (matErr) throw matErr;
      if (matData && matData.length > 0) {
        const filePaths = matData.map(m => m.file_path);
        const { data: topicsData, error: topErr } = await supabase.from('material_topics').select('topic').in('file_path', filePaths);
        if (topErr) throw topErr;
        if (topicsData) {
          const distinctTopics = [...new Set(topicsData.map(t => t.topic))].sort();
          setSTopicsList(distinctTopics);
        }
      }
    } catch (err) { console.error(err.message); }

    // Years are available as soon as Subject is picked — Topic stays optional.
    fetchSearchYears(sCategory, sub, sLanguage, null);
  };

  const handleSTopicChange = (e) => {
    const topic = e.target.value;
    setSTopic(topic);
    setSYear(''); setSMonth('');
    setSYearsList([]); setSMonthsList([]);
    setSearchResults([]); setSearchMessage('');
    // Re-fetch years: narrowed by topic if chosen, else the full subject-level list.
    fetchSearchYears(sCategory, sSubject, sLanguage, topic || null);
  };

  const handleSYearChange = (e) => {
    const year = e.target.value;
    setSYear(year);
    setSMonth(''); setSMonthsList([]);
    if (!year) return;
    fetchSearchMonths(sCategory, sSubject, sLanguage, sTopic || null, year);
  };

  // Minimum required: Language + Category + Subject. Topic/Year/Month remain optional.
  const handleSearch = async () => {
    if (!sLanguage || !sCategory || !sSubject) {
      setSearchMessage('Please select a Language, Category and Subject before searching.');
      return;
    }

    setIsSearching(true); setSearchResults([]); setSearchMessage('');

    try {
      let query = supabase
        .from('materials')
        .select('*')
        .eq('category', sCategory)
        .eq('subject', sSubject)
        .eq('language', sLanguage);

      if (sYear && sMonth) {
        const monthIndex = MONTH_NAMES.indexOf(sMonth) + 1;
        const startDate = `${sYear}-${monthIndex.toString().padStart(2, '0')}-01`;
        // Build the string directly: toISOString() shifts to UTC and drops the last day in IST
        const lastDay = new Date(sYear, monthIndex, 0).getDate();
        const endDate = `${sYear}-${monthIndex.toString().padStart(2, '0')}-${lastDay}`;
        query = query.gte('input_date', startDate).lte('input_date', endDate);
      } else if (sYear) {
        query = query.gte('input_date', `${sYear}-01-01`).lte('input_date', `${sYear}-12-31`);
      }

      if (sTopic) {
        const { data: topData, error: topErr } = await supabase.from('material_topics').select('file_path').eq('topic', sTopic);
        if (topErr) throw topErr;
        if (!topData || topData.length === 0) {
          setSearchMessage('No files found for this topic.');
          setIsSearching(false);
          return;
        }
        const validPaths = topData.map(t => t.file_path);
        query = query.in('file_path', validPaths);
      }

      const { data: materialsData, error } = await query;
      if (error) throw error;

      if (!materialsData || materialsData.length === 0) {
        setSearchMessage('No files found for the selected criteria.');
        setIsSearching(false);
        return;
      }

      processAndDisplayResults(materialsData);
    } catch (err) {
      console.error(err);
      setSearchMessage('An error occurred. Please try again.');
    } finally {
      setIsSearching(false);
    }
  };

  // ─── Browse Tab Handlers ────────────────────────────────────────────────────

  // NEW: Language is now the first filter here too.
  const handleBLanguageChange = (e) => {
    const lang = e.target.value;
    setBLanguage(lang);
    setBCategory(''); setBSubject(''); setBYear(''); setBMonth('');
    setBSubjectsList([]); setBYearsList([]); setBMonthsList([]);
    setSearchResults([]); setSearchMessage('');
  };

  const handleBCategoryChange = async (e) => {
    const cat = e.target.value;
    setBCategory(cat);
    setBSubject(''); setBYear(''); setBMonth('');
    setBSubjectsList([]); setBYearsList([]); setBMonthsList([]);
    setSearchResults([]); setSearchMessage('');
    if (!cat) return;
    try {
      const { data, error } = await supabase.from('category_subjects').select('subjects').eq('category', cat);
      if (error) throw error;
      if (data) setBSubjectsList(data.map(item => item.subjects));
    } catch (err) { console.error(err.message); }
  };

  const handleBSubjectChange = async (e) => {
    const sub = e.target.value;
    setBSubject(sub);
    setBYear(''); setBMonth('');
    setBYearsList([]); setBMonthsList([]);
    setSearchResults([]); setSearchMessage('');
    if (!sub) return;
    try {
      const { data, error } = await supabase
        .from('materials')
        .select('input_date')
        .eq('category', bCategory)
        .eq('subject', sub)
        .eq('language', bLanguage);
      if (error) throw error;
      if (data && data.length > 0) {
        const extractedYears = data.map(item => item.input_date ? parseInt(item.input_date.substring(0, 4), 10) : null).filter(year => year !== null && year >= 2022);
        setBYearsList([...new Set(extractedYears)].sort((a, b) => a - b));
      }
    } catch (err) { console.error(err.message); }
  };

  const handleBYearChange = async (e) => {
    const year = e.target.value;
    setBYear(year);
    setBMonth(''); setBMonthsList([]);
    if (!year) return;
    try {
      const { data, error } = await supabase
        .from('materials')
        .select('input_date')
        .eq('category', bCategory)
        .eq('subject', bSubject)
        .eq('language', bLanguage)
        .gte('input_date', `${year}-01-01`)
        .lte('input_date', `${year}-12-31`);
      if (error) throw error;
      if (data && data.length > 0) {
        const extractedMonthIndexes = data.map(item => item.input_date ? parseInt(item.input_date.substring(5, 7), 10) - 1 : null).filter(index => index !== null);
        const distinctIndexes = [...new Set(extractedMonthIndexes)].sort((a, b) => a - b);
        setBMonthsList(distinctIndexes.map(index => MONTH_NAMES[index]));
      }
    } catch (err) { console.error(err.message); }
  };

  const handleBrowse = async () => {
    if (!bLanguage || !bCategory || !bSubject || !bYear || !bMonth) {
      setSearchMessage('Please complete all filters before browsing.');
      return;
    }
    setIsSearching(true); setSearchResults([]); setSearchMessage('');
    try {
      const monthIndex = MONTH_NAMES.indexOf(bMonth) + 1;
      const startDate = `${bYear}-${monthIndex.toString().padStart(2, '0')}-01`;
      const lastDay = new Date(bYear, monthIndex, 0).getDate();
      const endDate = `${bYear}-${monthIndex.toString().padStart(2, '0')}-${lastDay}`;
      const { data: materialsData, error } = await supabase
        .from('materials')
        .select('*')
        .eq('category', bCategory)
        .eq('subject', bSubject)
        .eq('language', bLanguage)
        .gte('input_date', startDate)
        .lte('input_date', endDate);
      if (error) throw error;
      if (!materialsData || materialsData.length === 0) {
        setSearchMessage('No materials available for the selected period.');
        setIsSearching(false);
        return;
      }
      processAndDisplayResults(materialsData);
    } catch (err) {
      console.error(err);
      setSearchMessage('An error occurred. Please try again.');
    } finally {
      setIsSearching(false);
    }
  };

  // ── Group results into weeks using the SAME Mon-Sun calendar logic as
  //    CoordinatorDashboard's generateMonthWeeks, instead of the old
  //    Math.ceil(dayOfMonth / 7) approximation. Grouped by year-month-week so
  //    results spanning multiple months (Search tab with no Year/Month filter)
  //    don't collide into the same "Week 1" bucket.
  const processAndDisplayResults = (materialsData) => {
    const groupedByWeek = {};
    materialsData.forEach((file) => {
      if (!file.input_date) return;
      const dateOnly = file.input_date.split('T')[0];
      const [y, m] = dateOnly.split('-').map(Number);
      const weekNum = getWeekNumberForDate(dateOnly);
      if (weekNum === null) return;
      const key = `${y}-${m}-${weekNum}`;
      if (!groupedByWeek[key]) {
        groupedByWeek[key] = { year: y, month: m, week: weekNum, files: [] };
      }
      groupedByWeek[key].files.push(file);
    });
    const formattedResults = Object.values(groupedByWeek)
      .map((g) => ({
        ...g,
        files: g.files.sort((a, b) => new Date(a.input_date) - new Date(b.input_date)),
      }))
      .sort((a, b) => a.year - b.year || a.month - b.month || a.week - b.week);
    setSearchResults(formattedResults);
  };

  // ─── download via Edge Function → R2 presigned URL ─────────────────
  const handleDownloadFile = async (filePath, fileName) => {
    if (downloadingPath) return;
    setDownloadingPath(filePath);
    try {
      const { data: payload, error: fnError } = await supabase.functions.invoke('download-materials', {
        body: { file_path: filePath },
      });

      if (fnError) {
        throw new Error(payload?.error ?? fnError.message);
      }

      if (!payload?.url) {
        throw new Error('No download URL returned from server.');
      }

      const link = document.createElement('a');
      link.href = payload.url;
      document.body.appendChild(link);
      try {
        link.click();
      } finally {
        document.body.removeChild(link);
      }
    } catch (err) {
      alert(`Download Failed: ${err.message}`);
    } finally {
      setDownloadingPath(null);
    }
  };

  // Quick stats derived from current state
  const totalResultFiles = searchResults.reduce((sum, w) => sum + w.files.length, 0);
  const totalWeeks = searchResults.length;

  // Minimum required for each tab now includes Language
  const canSearch = !isSearching && sLanguage && sCategory && sSubject;
  const canBrowse = !isSearching && bLanguage && bCategory && bSubject && bYear && bMonth;

  return (
    <div className="dashboard-page">
      <div className="dashboard-container">

        {/* Header Block */}
        <div className="dashboard-header">
          <div className="dashboard-header-text">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <img src={logo} alt="Parichay Logo" style={{ width: '40px', height: '40px', objectFit: 'contain' }} />
              <h1>Teacher Discovery Dashboard</h1>
            </div>
            <p>Filter by timeline and topic to find learning materials.</p>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            {fromCoordinator && (
              <button onClick={() => navigate('/coordinator')} className="switch-dashboard-btn">
                Back to Coordinator
              </button>
            )}
            <button onClick={handleLogout} className="logout-btn">
              Log Out
            </button>
          </div>
        </div>

        {/* Stat Cards Row */}
        <div className="stats-row">
          <div className="stat-card" style={{ '--accent-color': '#16a34a', '--accent-bg': '#dcfce7' }}>
            <div>
              <div className="stat-card-value">{categories.length}</div>
              <div className="stat-card-label">Categories</div>
            </div>
            <div className="stat-card-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-7.5L9 4H5a2 2 0 0 0-2 2v1z"></path>
              </svg>
            </div>
          </div>
          <div className="stat-card" style={{ '--accent-color': '#f59e0b', '--accent-bg': '#fef3c7' }}>
            <div>
              <div className="stat-card-value">{sSubjectsList.length || bSubjectsList.length}</div>
              <div className="stat-card-label">Subjects Loaded</div>
            </div>
            <div className="stat-card-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
              </svg>
            </div>
          </div>
          <div className="stat-card" style={{ '--accent-color': '#2563eb', '--accent-bg': '#dbeafe' }}>
            <div>
              <div className="stat-card-value">{totalWeeks}</div>
              <div className="stat-card-label">Weeks Found</div>
            </div>
            <div className="stat-card-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2"></rect>
                <path d="M16 2v4M8 2v4M3 10h18"></path>
              </svg>
            </div>
          </div>
          <div className="stat-card" style={{ '--accent-color': '#dc2626', '--accent-bg': '#fee2e2' }}>
            <div>
              <div className="stat-card-value">{totalResultFiles}</div>
              <div className="stat-card-label">Materials Found</div>
            </div>
            <div className="stat-card-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <path d="M14 2v6h6"></path>
              </svg>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="tab-nav">
          <button
            onClick={() => handleTabSwitch('search')}
            className={`tab-btn ${activeTab === 'search' ? 'active' : ''}`}
          >
            Search by Topic
          </button>
          <button
            onClick={() => handleTabSwitch('browse')}
            className={`tab-btn ${activeTab === 'browse' ? 'active' : ''}`}
          >
            Browse All Materials
          </button>
        </div>

        {/* Filters */}
        <div className="filters-panel">

          {activeTab === 'search' && (
            <>
              <div className="filter-group">
                <label>Language <span style={{ color: '#dc2626' }}>*</span></label>
                <select value={sLanguage} onChange={handleSLanguageChange}>
                  <option value="">-- Select Language --</option>
                  {LANGUAGES.map((lang) => (
                    <option key={lang.value} value={lang.value}>{lang.name}</option>
                  ))}
                </select>
              </div>
              <div className="filter-group">
                <label>Category <span style={{ color: '#dc2626' }}>*</span></label>
                <select value={sCategory} onChange={handleSCategoryChange} disabled={!sLanguage}>
                  <option value="">-- Select Category --</option>
                  {categories.map((cat, idx) => <option key={idx} value={cat}>{cat}</option>)}
                </select>
              </div>
              <div className="filter-group">
                <label>Subject <span style={{ color: '#dc2626' }}>*</span></label>
                <select value={sSubject} onChange={handleSSubjectChange} disabled={!sCategory}>
                  <option value="">-- Select Subject --</option>
                  {sSubjectsList.map((sub, idx) => <option key={idx} value={sub}>{sub}</option>)}
                </select>
              </div>
              <div className="filter-group">
                <label>Topic <span style={{ color: '#6b7280', fontSize: '0.75rem' }}>(optional)</span></label>
                <select value={sTopic} onChange={handleSTopicChange} disabled={!sSubject || sTopicsList.length === 0}>
                  <option value="">-- All Topics --</option>
                  {sTopicsList.map((top, idx) => <option key={idx} value={top}>{top}</option>)}
                </select>
              </div>
              <div className="filter-group">
                <label>Year <span style={{ color: '#6b7280', fontSize: '0.75rem' }}>(optional)</span></label>
                <select value={sYear} onChange={handleSYearChange} disabled={!sSubject || sYearsList.length === 0}>
                  <option value="">-- All Years --</option>
                  {sYearsList.map((yr, idx) => <option key={idx} value={yr}>{yr}</option>)}
                </select>
              </div>
              <div className="filter-group">
                <label>Month <span style={{ color: '#6b7280', fontSize: '0.75rem' }}>(optional)</span></label>
                <select value={sMonth} onChange={(e) => setSMonth(e.target.value)} disabled={!sYear || sMonthsList.length === 0}>
                  <option value="">-- All Months --</option>
                  {sMonthsList.map((mon, idx) => <option key={idx} value={mon}>{mon}</option>)}
                </select>
              </div>
              <div className="filter-group">
                <button onClick={handleSearch} disabled={!canSearch} className="filter-action-btn">
                  {isSearching ? 'Searching...' : 'Search'}
                </button>
              </div>
            </>
          )}

          {activeTab === 'browse' && (
            <>
              <div className="filter-group">
                <label>Language <span style={{ color: '#dc2626' }}>*</span></label>
                <select value={bLanguage} onChange={handleBLanguageChange}>
                  <option value="">-- Select Language --</option>
                  {LANGUAGES.map((lang) => (
                    <option key={lang.value} value={lang.value}>{lang.name}</option>
                  ))}
                </select>
              </div>
              <div className="filter-group">
                <label>Category</label>
                <select value={bCategory} onChange={handleBCategoryChange} disabled={!bLanguage}>
                  <option value="">-- Select Category --</option>
                  {categories.map((cat, idx) => <option key={idx} value={cat}>{cat}</option>)}
                </select>
              </div>
              <div className="filter-group">
                <label>Subject</label>
                <select value={bSubject} onChange={handleBSubjectChange} disabled={!bCategory}>
                  <option value="">-- Select Subject --</option>
                  {bSubjectsList.map((sub, idx) => <option key={idx} value={sub}>{sub}</option>)}
                </select>
              </div>
              <div className="filter-group">
                <label>Year</label>
                <select value={bYear} onChange={handleBYearChange} disabled={!bSubject || bYearsList.length === 0}>
                  <option value="">-- Select Year --</option>
                  {bYearsList.map((yr, idx) => <option key={idx} value={yr}>{yr}</option>)}
                </select>
              </div>
              <div className="filter-group">
                <label>Month</label>
                <select value={bMonth} onChange={(e) => setBMonth(e.target.value)} disabled={!bYear || bMonthsList.length === 0}>
                  <option value="">-- Select Month --</option>
                  {bMonthsList.map((mon, idx) => <option key={idx} value={mon}>{mon}</option>)}
                </select>
              </div>
              <div className="filter-group" style={{ gridColumn: 'span 2' }}>
                <button onClick={handleBrowse} disabled={!canBrowse} className="filter-action-btn">
                  {isSearching ? 'Browsing...' : 'Browse Materials'}
                </button>
              </div>
            </>
          )}
        </div>

        {searchMessage && (
          <div className="status-message">
            <p>{searchMessage}</p>
          </div>
        )}

        {searchResults.length > 0 && (
          <div className="results-list">
            {searchResults.map((weekData) => {
              const firstDate = weekData.files[0]?.input_date;
              const weekMonthYear = firstDate
                ? `${MONTH_NAMES[parseInt(firstDate.substring(5, 7), 10) - 1]} ${firstDate.substring(0, 4)}`
                : null;
              return (
              <div key={`${weekData.year}-${weekData.month}-${weekData.week}`} className="week-card">
                <div className="week-card-header">
                  <h3 className="week-card-title">
                    <span className="week-dot"></span>
                    Week {weekData.week}
                    {weekMonthYear && (
                      <span className="week-month-year-badge">{weekMonthYear}</span>
                    )}
                  </h3>
                </div>
                <div>
                  <ul className="file-list">
                    {weekData.files.map((file, idx) => {
                      const fileMonth = file.input_date
                        ? MONTH_NAMES[parseInt(file.input_date.substring(5, 7), 10) - 1]
                        : null;
                      return (
                      <li key={idx} className="file-row">
                        <div className="file-info">
                          <span className="file-type-badge">
                            {file.file_type}
                          </span>
                          {file.language && (
                            <span className="file-type-badge">{file.language}</span>
                          )}
                          {fileMonth && (
                            <span className="file-month-badge">{fileMonth}</span>
                          )}
                          <button
                            onClick={() => handleDownloadFile(file.file_path, file.file_name)}
                            disabled={downloadingPath !== null}
                            className="file-name-btn"
                            title={`Download ${file.file_name}`}
                          >
                            {file.file_name}
                            {downloadingPath === file.file_path && (
                              <svg className="spinner" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                              </svg>
                            )}
                          </button>
                        </div>
                      </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}