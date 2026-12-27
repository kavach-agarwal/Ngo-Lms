import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import './AdminDashboard.css';
import logo2 from '../assets/logo2.png';

// ==================== VALIDATION HELPERS ====================
const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.(com|org|net|edu|gov|in|co|io|info|ai|me)$/;

const validateName = (value) => {
  if (!value.trim()) return 'Name cannot be empty.';
  return '';
};

const validatePhone = (value) => {
  const trimmed = value.trim();
  if (!trimmed) return 'Phone number cannot be empty.';
  if (!/^\d+$/.test(trimmed)) return 'Phone number must contain digits only.';
  if (trimmed.length !== 10) return 'Phone number must be exactly 10 digits.';
  return '';
};

const validateEmail = (value) => {
  const trimmed = value.trim();
  if (!trimmed) return 'Email cannot be empty.';
  if (!EMAIL_REGEX.test(trimmed)) return 'Enter a valid lowercase email (e.g. name@example.com).';
  return '';
};

const validateCategory = (value) => {
  if (!value.trim()) return 'Category cannot be empty.';
  return '';
};

const validateCoordCategories = (value) => {
  if (!Array.isArray(value) || value.length === 0) return 'Select at least one category.';
  return '';
};

const validatesubjects = (value) => {
  const subs = value.split(',').map((s) => s.trim()).filter(Boolean);
  if (!subs.length) return 'Enter at least one subject.';
  return '';
};

const formatTitleCase = (str) => {
  const trimmed = str.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
};

const emptyErrors = {
  name: '',
  email_id: '',
  phone_number: '',
  category: '',
  coordCategories: '',
  subjects: '',
  form: '',
};

const errorTextStyle = {
  color: 'var(--coral)',
  fontSize: '0.8rem',
  marginTop: '4px',
  marginBottom: '8px',
  display: 'block',
};

const formErrorStyle = {
  background: '#fff',
  color: 'var(--text)',
  border: '1px solid var(--border)',
  borderLeft: '3px solid var(--coral)',
  padding: '10px 14px',
  borderRadius: '4px',
  marginBottom: '14px',
  fontSize: '0.875rem',
};

const successStyle = {
  background: '#fff',
  color: 'var(--text)',
  border: '1px solid var(--border)',
  borderLeft: '3px solid var(--teal)',
  padding: '10px 14px',
  borderRadius: '4px',
  marginBottom: '14px',
  fontSize: '0.875rem',
};

const errorInputStyle = {
  borderColor: 'var(--coral)',
};

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('coordinators');
  const [coordinators, setCoordinators] = useState([]);
  const [users, setUsers] = useState([]);
  const [categoryMappings, setCategoryMappings] = useState({});
  // Map of email_id -> array of categories assigned to that coordinator (a coordinator can belong to multiple)
  const [coordinatorCategories, setCoordinatorCategories] = useState({});
  const [isLoading, setIsLoading] = useState(true);

  // --- NEW STATES FOR HEADER & ADBLOCKER ---
  const [adblockWarning, setAdblockWarning] = useState(false);
  const [currentUserEmail, setCurrentUserEmail] = useState('');

  const [isCoordModalOpen, setIsCoordModalOpen] = useState(false);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isAddSubjectModalOpen, setIsAddSubjectModalOpen] = useState(false);
  const [isForgotPasswordModalOpen, setIsForgotPasswordModalOpen] = useState(false);

  const [editingEmail, setEditingEmail] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email_id: '',
    phone_number: '',
    category: '',
    subjects: '',
    targetCategory: '',
  });
  // Selected categories for the coordinator being added/edited (multi-select)
  const [coordCategories, setCoordCategories] = useState([]);
  const [errors, setErrors] = useState({ ...emptyErrors });

  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotMsg, setForgotMsg] = useState({ type: '', text: '' });
  const [forgotLoading, setForgotLoading] = useState(false);

  const navigate = useNavigate();

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    const newValue = name === 'email_id' ? value.toLowerCase() : value;
    setFormData({ ...formData, [name]: newValue });

    let errorMsg = '';
    if (name === 'name') errorMsg = validateName(newValue);
    else if (name === 'email_id') errorMsg = validateEmail(newValue);
    else if (name === 'phone_number') errorMsg = validatePhone(newValue);
    else if (name === 'category') errorMsg = validateCategory(newValue);
    else if (name === 'subjects') errorMsg = validatesubjects(newValue);

    setErrors((prev) => ({ ...prev, [name]: errorMsg, form: '' }));
  };

  // Toggles a category on/off in the coordinator's multi-select category list
  const toggleCoordCategory = (cat) => {
    setCoordCategories((prev) => {
      const next = prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat];
      setErrors((prevErrors) => ({ ...prevErrors, coordCategories: validateCoordCategories(next), form: '' }));
      return next;
    });
  };

  const closeAllModals = () => {
    setIsCoordModalOpen(false);
    setIsUserModalOpen(false);
    setIsCategoryModalOpen(false);
    setIsAddSubjectModalOpen(false);
    setEditingEmail(null);
    setFormData({ name: '', email_id: '', phone_number: '', category: '', subjects: '', targetCategory: '' });
    setCoordCategories([]);
    setErrors({ ...emptyErrors });
  };

  const closeForgotModal = () => {
    setIsForgotPasswordModalOpen(false);
    setForgotEmail('');
    setForgotMsg({ type: '', text: '' });
    setForgotLoading(false);
  };

  // Groups coordinator_category rows into { email_id: [category, category, ...] }
  const groupCoordinatorCategories = (rows) => {
    const grouped = {};
    (rows || []).forEach((r) => {
      if (!grouped[r.email_id]) grouped[r.email_id] = [];
      if (r.category?.trim()) grouped[r.email_id].push(r.category);
    });
    return grouped;
  };

  const refreshCoordinatorCategories = async () => {
    const { data, error } = await supabase.from('coordinator_category').select('*');
    if (error) { console.error('Failed to refresh coordinator categories:', error.message); return; }
    setCoordinatorCategories(groupCoordinatorCategories(data));
  };

  useEffect(() => {
    async function fetchData() {
      try {
        // 1. Get current logged in user
        const { data: authData } = await supabase.auth.getUser();
        if (authData?.user) {
          setCurrentUserEmail(authData.user.email);
        }

        // 2. Fetch table data while checking for errors (adblocker/403)
        const { data: coord, error: coordErr } = await supabase.from('coordinator').select('*');
        if (coordErr && (coordErr.message === 'Failed to fetch' || coordErr.code === '403')) setAdblockWarning(true);

        const { data: userData, error: userErr } = await supabase.from('users').select('*');
        if (userErr && (userErr.message === 'Failed to fetch' || userErr.code === '403')) setAdblockWarning(true);

        const { data: subjects, error: subjErr } = await supabase.from('category_subjects').select('*');
        if (subjErr && (subjErr.message === 'Failed to fetch' || subjErr.code === '403')) setAdblockWarning(true);

        const { data: coordCats, error: coordCatErr } = await supabase.from('coordinator_category').select('*');
        if (coordCatErr && (coordCatErr.message === 'Failed to fetch' || coordCatErr.code === '403')) setAdblockWarning(true);

        if (coord) setCoordinators(coord);
        if (userData) setUsers(userData);
        if (subjects) {
          const grouped = {};
          subjects.forEach((s) => {
            if (!grouped[s.category]) grouped[s.category] = [];
            if (s.subjects?.trim()) grouped[s.category].push(s.subjects);
          });
          setCategoryMappings(grouped);
        }
        if (coordCats) setCoordinatorCategories(groupCoordinatorCategories(coordCats));
      } catch (err) {
        if (err.message === 'Failed to fetch' || err.code === '403') {
          setAdblockWarning(true);
        }
        console.error("Fetch error:", err);
      } finally {
        setIsLoading(false);
      }
    }
    fetchData();
  }, []);

  // ==================== COORDINATORS CRUD ====================
  const openCoordModal = (coord = null) => {
    setErrors({ ...emptyErrors });
    if (coord) {
      setEditingEmail(coord.email_id);
      setFormData({ ...formData, name: coord.name, email_id: coord.email_id, phone_number: coord.phone_number || '' });
      setCoordCategories(coordinatorCategories[coord.email_id] || []);
    } else {
      setEditingEmail(null);
      setFormData({ ...formData, name: '', email_id: '', phone_number: '' });
      setCoordCategories([]);
    }
    setIsCoordModalOpen(true);
  };

  const saveCoordinator = async (e) => {
    e.preventDefault();

    const nameError = validateName(formData.name);
    const phoneError = validatePhone(formData.phone_number);
    const emailError = validateEmail(formData.email_id);
    const coordCategoriesError = validateCoordCategories(coordCategories);

    if (nameError || phoneError || emailError || coordCategoriesError) {
      setErrors((prev) => ({ ...prev, name: nameError, phone_number: phoneError, email_id: emailError, coordCategories: coordCategoriesError }));
      return;
    }

    const payload = {
      name: formData.name.trim(),
      phone_number: formData.phone_number.trim(),
      email_id: formData.email_id.trim().toLowerCase(),
    };
    const finalEmail = payload.email_id;

    try {
      if (editingEmail) {
        const { error } = await supabase
          .from('coordinator')
          .update(payload)
          .eq('email_id', editingEmail);
        if (error) throw error;

        // IMPORTANT: if the email was changed, the coordinator_category_email_id_fkey
        // (ON UPDATE CASCADE) plus the DB-side email-sync trigger already renamed every
        // coordinator_category row from editingEmail -> finalEmail as part of the UPDATE
        // above. By this point NO rows exist under editingEmail anymore, so we must
        // delete/insert against finalEmail (the row's current identity), not the stale
        // pre-edit editingEmail — otherwise this delete silently matches nothing and the
        // following insert either unions with or duplicate-key-collides against the
        // cascaded rows.
        const { error: delCatErr } = await supabase.from('coordinator_category').delete().eq('email_id', finalEmail);
        if (delCatErr) throw delCatErr;
        const catRows = coordCategories.map((cat) => ({ email_id: finalEmail, category: cat }));
        if (catRows.length > 0) {
          const { error: catErr } = await supabase.from('coordinator_category').insert(catRows);
          if (catErr) throw catErr;
        }

        alert('Coordinator updated');
      } else {
        const { error } = await supabase.from('coordinator').insert(payload);
        if (error) throw error;

        // Trigger auto-fills user_id_coordinator on each of these inserts.
        const catRows = coordCategories.map((cat) => ({ email_id: finalEmail, category: cat }));
        const { error: catErr } = await supabase.from('coordinator_category').insert(catRows);
        if (catErr) throw catErr;

        alert('Coordinator added');
      }

      setIsCoordModalOpen(false);
      const { data, error: fetchError } = await supabase.from('coordinator').select('*');
      if (fetchError) { alert('Saved, but failed to refresh: ' + fetchError.message); return; }
      if (data) setCoordinators(data);
      await refreshCoordinatorCategories();
    } catch (error) {
      if (error.code === '23505') {
        setErrors((prev) => ({ ...prev, form: 'This email or phone number is already registered.' }));
      } else if (error.code === '23514') {
        setErrors((prev) => ({ ...prev, form: "One of the values entered doesn't meet the required format." }));
      } else {
        setErrors((prev) => ({ ...prev, form: 'Could not save: ' + error.message }));
      }
    }
  };

  const deleteCoordinator = async (coord) => {
    if (!confirm(`Delete ${coord.name}?`)) return;
    const { error } = await supabase.functions.invoke('delete-coordinator', {
      body: { email_id: coord.email_id, type: 'coordinator' },
    });
    if (error) { alert('Failed to delete coordinator: ' + error.message); return; }
    const { data: refreshed } = await supabase.from('coordinator').select('*');
    setCoordinators(refreshed || []);
    // coordinator_category rows cascade-delete in the DB (ON DELETE CASCADE),
    // so just re-pull local state to reflect that.
    await refreshCoordinatorCategories();
  };

  // ==================== USERS CRUD ====================
  const openUserModal = (user = null) => {
    setErrors({ ...emptyErrors });
    if (user) {
      setEditingEmail(user.email_id);
      setFormData({ ...formData, name: user.name, email_id: user.email_id, phone_number: user.phone_number || '' });
    } else {
      setEditingEmail(null);
      setFormData({ ...formData, name: '', email_id: '', phone_number: '' });
    }
    setIsUserModalOpen(true);
  };

  const saveUser = async (e) => {
    e.preventDefault();

    const nameError = validateName(formData.name);
    const phoneError = validatePhone(formData.phone_number);
    const emailError = validateEmail(formData.email_id);

    if (nameError || phoneError || emailError) {
      setErrors((prev) => ({ ...prev, name: nameError, phone_number: phoneError, email_id: emailError }));
      return;
    }

    const payload = {
      name: formData.name.trim(),
      phone_number: formData.phone_number.trim(),
      email_id: formData.email_id.trim().toLowerCase(),
    };

    try {
      if (editingEmail) {
        const { error } = await supabase
          .from('users')
          .update(payload)
          .eq('email_id', editingEmail);
        if (error) throw error;
        alert('Teacher updated');
      } else {
        const { error } = await supabase.from('users').insert(payload);
        if (error) throw error;
        alert('Teacher added');
      }

      setIsUserModalOpen(false);
      const { data, error: fetchError } = await supabase.from('users').select('*');
      if (fetchError) { alert('Saved, but failed to refresh: ' + fetchError.message); return; }
      if (data) setUsers(data);
    } catch (error) {
      if (error.code === '23505') {
        setErrors((prev) => ({ ...prev, form: 'This email or phone number is already registered.' }));
      } else if (error.code === '23514') {
        setErrors((prev) => ({ ...prev, form: "One of the values entered doesn't meet the required format." }));
      } else {
        setErrors((prev) => ({ ...prev, form: 'Could not save: ' + error.message }));
      }
    }
  };

  const deleteUser = async (user) => {
    if (!confirm(`Delete ${user.name}?`)) return;
    const { error } = await supabase.functions.invoke('delete-coordinator', {
      body: { email_id: user.email_id, type: 'user' },
    });
    if (error) { alert('Failed to delete Teacher: ' + error.message); return; }
    const { data: refreshed } = await supabase.from('users').select('*');
    setUsers(refreshed || []);
  };

  // ==================== SUBJECTS & CATEGORY CRUD ====================
  const refreshCategoryMappings = async () => {
    const { data, error } = await supabase.from('category_subjects').select('*');
    if (error) { alert('Failed to refresh subjects: ' + error.message); return; }
    if (data) {
      const grouped = {};
      data.forEach((s) => {
        if (!grouped[s.category]) grouped[s.category] = [];
        if (s.subjects?.trim()) grouped[s.category].push(s.subjects);
      });
      setCategoryMappings(grouped);
    }
  };

  const saveCategory = async (e) => {
    e.preventDefault();
    const categoryError = validateCategory(formData.category);
    const subjectsError = validatesubjects(formData.subjects);
    if (categoryError || subjectsError) {
      setErrors((prev) => ({ ...prev, category: categoryError, subjects: subjectsError }));
      return;
    }
    const cat = formatTitleCase(formData.category);
    const subs = formData.subjects.split(',').map((s) => formatTitleCase(s)).filter(Boolean);
    const inserts = subs.map((sub) => ({ category: cat, subjects: sub }));
    try {
      const { error } = await supabase.from('category_subjects').insert(inserts);
      if (error) throw error;
      alert('Category created');
    } catch (error) {
      if (error.code === '23505') setErrors((prev) => ({ ...prev, form: 'This category/subject combination already exists.' }));
      else if (error.code === '23514') setErrors((prev) => ({ ...prev, form: "One of the values entered doesn't meet the required format." }));
      else setErrors((prev) => ({ ...prev, form: 'Could not save: ' + error.message }));
      return;
    }
    setIsCategoryModalOpen(false);
    await refreshCategoryMappings();
  };

  const addsubjects = async (e) => {
    e.preventDefault();
    const subjectsError = validatesubjects(formData.subjects);
    if (subjectsError) { setErrors((prev) => ({ ...prev, subjects: subjectsError })); return; }
    const subs = formData.subjects.split(',').map((s) => formatTitleCase(s)).filter(Boolean);
    const inserts = subs.map((sub) => ({ category: formData.targetCategory, subjects: sub }));
    try {
      const { error } = await supabase.from('category_subjects').insert(inserts);
      if (error) throw error;
      alert('Subjects added');
    } catch (error) {
      if (error.code === '23505') setErrors((prev) => ({ ...prev, form: 'One or more of these subjects already exist in this category.' }));
      else if (error.code === '23514') setErrors((prev) => ({ ...prev, form: "One of the values entered doesn't meet the required format." }));
      else setErrors((prev) => ({ ...prev, form: 'Could not save: ' + error.message }));
      return;
    }
    setIsAddSubjectModalOpen(false);
    await refreshCategoryMappings();
  };

  const deleteCategory = async (cat) => {
    if (!confirm(`Delete category "${cat}"? All subjects will be removed.`)) return;
    const { error } = await supabase.from('category_subjects').delete().eq('category', cat);
    if (error) { alert('Failed to delete category: ' + error.message); return; }
    await refreshCategoryMappings();
    // NOTE: category_subjects has no cascading link into coordinator_category
    // (they're related only by matching text, not an FK), so deleting a
    // category here does NOT remove it from any coordinator's assigned list.
    // Refresh that too so stale/orphaned assignments are visible, not hidden.
    await refreshCoordinatorCategories();
  };

  const deleteSubject = async (cat, sub) => {
    if (!confirm(`Remove "${sub}" from "${cat}"?`)) return;
    const { error } = await supabase.from('category_subjects').delete().match({ category: cat, subjects: sub });
    if (error) { alert('Failed to remove subject: ' + error.message); return; }
    await refreshCategoryMappings();
  };

  // ==================== FORGOT PASSWORD ====================
  const sendPasswordReset = async (e) => {
    e.preventDefault();
    const trimmed = forgotEmail.trim().toLowerCase();
    const emailError = validateEmail(trimmed);
    if (emailError) { setForgotMsg({ type: 'error', text: emailError }); return; }
    setForgotLoading(true);
    setForgotMsg({ type: '', text: '' });
    const { error } = await supabase.functions.invoke('forget_password', { body: { targetEmail: trimmed } });
    setForgotLoading(false);
    if (error) {
      let msg = 'Failed to send reset email.';
      try { const body = await error.context.json(); msg = body.error || msg; } catch {}
      setForgotMsg({ type: 'error', text: msg });
      return;
    }
    setForgotMsg({ type: 'success', text: `Reset link sent to ${trimmed}` });
    setForgotEmail('');
  };

  // ==================== LOGOUT ====================
  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) { alert('Failed to sign out: ' + error.message); return; }
    navigate('/');
  };

  const totalsubjects = Object.values(categoryMappings).reduce((a, b) => a + b.length, 0);
  const availableCategories = Object.keys(categoryMappings).sort();

  if (isLoading)
    return (
      <div className="ad-loading">
        <div className="ad-spinner" />
        <p>Loading dashboard…</p>
      </div>
    );

  return (
    <div className="ad-root">
      <header className="ad-header">
        <div className="ad-logo">
          <div className="ad-logomark">
            <img src={logo2} alt="Parichay Logo" />
          </div>
          <div>
            <span className="ad-brand">Parichay</span>
            <span className="ad-brand-sub">Ek Pehchaan Welfare Foundation</span>
          </div>
        </div>
        <div className="ad-header-right" style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          
          {/* USER EMAIL DISPLAY */}
          {currentUserEmail && (
            <span style={{ fontSize: '0.9rem', color: 'var(--body)', fontWeight: '500' }}>
              Logged in as: <strong>{currentUserEmail}</strong>
            </span>
          )}

          <span className="ad-live-pill"><span className="ad-live-dot" />Live</span>
          <button className="ad-forgot-btn" onClick={() => { setForgotEmail(''); setForgotMsg({ type: '', text: '' }); setIsForgotPasswordModalOpen(true); }}>
            🔑 Reset Password
          </button>
          <button className="ad-logout-btn" onClick={handleLogout}>Sign Out</button>
        </div>
      </header>

      {/* ADBLOCKER WARNING BANNER */}
      {adblockWarning && (
        <div style={{ background: 'var(--coral)', color: '#fff', padding: '12px', textAlign: 'center', fontWeight: 'bold', fontSize: '0.95rem' }}>
          🛑 Heads up! It looks like you have an Adblocker or Privacy Shield turned on. Please disable it or whitelist this site to load the dashboard correctly.
        </div>
      )}

      <main className="ad-main">
        <div className="ad-stats-grid">
          <div className="ad-stat-card ad-stat--teal">
            <div className="ad-stat-left"><span className="ad-stat-num">{coordinators.length}</span><span className="ad-stat-label">Total Coordinators</span></div>
            <span className="ad-stat-icon">👥</span>
          </div>
          <div className="ad-stat-card ad-stat--amber">
            <div className="ad-stat-left"><span className="ad-stat-num">{users.length}</span><span className="ad-stat-label">Active Teachers</span></div>
            <span className="ad-stat-icon">🤝</span>
          </div>
          <div className="ad-stat-card ad-stat--coral">
            <div className="ad-stat-left"><span className="ad-stat-num">{Object.keys(categoryMappings).length}</span><span className="ad-stat-label">Categories</span></div>
            <span className="ad-stat-icon">📁</span>
          </div>
          <div className="ad-stat-card ad-stat--sky">
            <div className="ad-stat-left"><span className="ad-stat-num">{totalsubjects}</span><span className="ad-stat-label">Total Subjects</span></div>
            <span className="ad-stat-icon">📖</span>
          </div>
        </div>

        <div className="ad-tabs">
          {[
            { id: 'coordinators', label: 'Coordinators' },
            { id: 'Teachers', label: 'Teachers' },
            { id: 'subjects', label: 'Categories' },
          ].map(({ id, label }) => (
            <button key={id} className={`ad-tab${activeTab === id ? ' ad-tab--active' : ''}`} onClick={() => setActiveTab(id)}>
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'coordinators' && (
          <div className="ad-panel ad-fade">
            <div className="ad-panel-head">
              <div><h2 className="ad-panel-title">Coordinators</h2><p className="ad-panel-sub">Manage platform administrators</p></div>
              <button className="ad-btn-primary" onClick={() => openCoordModal()}>+ Add Coordinator</button>
            </div>
            <div className="ad-table-wrap">
              <table className="ad-table">
                <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Category</th><th>Actions</th></tr></thead>
                <tbody>
                  {coordinators.map((c) => (
                    <tr key={c.email_id}>
                      <td><div className="ad-user-cell"><span className="ad-avatar ad-avatar--teal">{c.name.charAt(0).toUpperCase()}</span><span className="ad-cell-name">{c.name}</span></div></td>
                      <td className="ad-muted">{c.email_id}</td>
                      <td className="ad-muted">{c.phone_number || '—'}</td>
                      <td className="ad-muted">{(coordinatorCategories[c.email_id] || []).join(', ') || '—'}</td>
                      <td><div className="ad-actions">
                        <button className="ad-btn-edit" onClick={() => openCoordModal(c)}>Edit</button>
                        <button className="ad-btn-del" onClick={() => deleteCoordinator(c)}>Delete</button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'Teachers' && (
          <div className="ad-panel ad-fade">
            <div className="ad-panel-head">
              <div><h2 className="ad-panel-title">Community Teachers</h2><p className="ad-panel-sub">Registered learners and supporters</p></div>
              <button className="ad-btn-primary" onClick={() => openUserModal()}>+ Register Teachers</button>
            </div>
            <div className="ad-table-wrap">
              <table className="ad-table">
                <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Actions</th></tr></thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.email_id}>
                      <td><div className="ad-user-cell"><span className="ad-avatar ad-avatar--amber">{u.name.charAt(0).toUpperCase()}</span><span className="ad-cell-name">{u.name}</span></div></td>
                      <td className="ad-muted">{u.email_id}</td>
                      <td className="ad-muted">{u.phone_number || '—'}</td>
                      <td><div className="ad-actions">
                        <button className="ad-btn-edit" onClick={() => openUserModal(u)}>Edit</button>
                        <button className="ad-btn-del" onClick={() => deleteUser(u)}>Delete</button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'subjects' && (
          <div className="ad-fade">
            <div className="ad-subjects-toolbar">
              <button className="ad-btn-primary" onClick={() => { setErrors({ ...emptyErrors }); setFormData({ ...formData, category: '', subjects: '' }); setIsCategoryModalOpen(true); }}>
                + New Category
              </button>
            </div>
            <div className="ad-cat-grid">
              {Object.entries(categoryMappings).map(([cat, subs], idx) => (
                <div key={cat} className={`ad-cat-card ad-cat--${idx % 4}`}>
                  <div className="ad-cat-top"><h3 className="ad-cat-name">{cat}</h3><span className="ad-cat-count">{subs.length} subjects</span></div>
                  <div className="ad-chips">
                    {subs.map((s) => (
                      <span key={s} className="ad-chip">{s}
                        <button className="ad-chip-del" onClick={() => deleteSubject(cat, s)} title={`Remove ${s}`}>✕</button>
                      </span>
                    ))}
                  </div>
                  <div className="ad-cat-foot">
                    <button className="ad-btn-ghost" onClick={() => { setErrors({ ...emptyErrors }); setFormData({ ...formData, targetCategory: cat, subjects: '' }); setIsAddSubjectModalOpen(true); }}>+ Add Subject</button>
                    <button className="ad-btn-ghost ad-btn-ghost--danger" onClick={() => deleteCategory(cat)}>Delete Category</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* ══════════ MODALS ══════════ */}

      {isCoordModalOpen && (
        <div className="ad-overlay" onClick={closeAllModals}>
          <div className="ad-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ad-modal-header">
              <h2>{editingEmail ? 'Edit Coordinator' : 'Add Coordinator'}</h2>
              <button className="ad-modal-close" onClick={closeAllModals}>✕</button>
            </div>
            <form onSubmit={saveCoordinator} autoComplete="off">
              {errors.form && <div style={formErrorStyle}>{errors.form}</div>}
              <label className="ad-field-label">Full Name</label>
              <input name="name" value={formData.name} onChange={handleInputChange} placeholder="e.g. Priya Sharma" required autoComplete="off" style={errors.name ? errorInputStyle : undefined} />
              {errors.name && <span style={errorTextStyle}>{errors.name}</span>}

              <label className="ad-field-label">Email</label>
              <input name="email_id" type="text" value={formData.email_id} onChange={handleInputChange} placeholder="e.g. priya@example.com" required autoComplete="off" style={errors.email_id ? errorInputStyle : undefined} />
              {errors.email_id && <span style={errorTextStyle}>{errors.email_id}</span>}

              <label className="ad-field-label">Phone Number</label>
              <input name="phone_number" value={formData.phone_number} onChange={handleInputChange} placeholder="e.g. 9876543210" required autoComplete="off" style={errors.phone_number ? errorInputStyle : undefined} />
              {errors.phone_number && <span style={errorTextStyle}>{errors.phone_number}</span>}

              <label className="ad-field-label">Categories <span className="ad-optional">(select one or more)</span></label>
              <div
                className="ad-checkbox-list"
                style={{
                  border: `1px solid ${errors.coordCategories ? 'var(--coral)' : 'var(--border)'}`,
                  borderRadius: '4px',
                  padding: '10px 12px',
                  maxHeight: '160px',
                  overflowY: 'auto',
                  marginBottom: '4px',
                }}
              >
                {availableCategories.length === 0 && (
                  <span style={{ fontSize: '0.85rem', color: 'var(--body)' }}>
                    No categories exist yet. Create one under the Categories tab first.
                  </span>
                )}
                {availableCategories.map((cat) => (
                  <label key={cat} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 0', fontWeight: 'normal', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={coordCategories.includes(cat)}
                      onChange={() => toggleCoordCategory(cat)}
                    />
                    {cat}
                  </label>
                ))}
              </div>
              {errors.coordCategories && <span style={errorTextStyle}>{errors.coordCategories}</span>}

              <div className="ad-modal-btns">
                <button type="button" className="ad-modal-cancel" onClick={closeAllModals}>Cancel</button>
                <button type="submit" className="ad-modal-save">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isUserModalOpen && (
        <div className="ad-overlay" onClick={closeAllModals}>
          <div className="ad-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ad-modal-header">
              <h2>{editingEmail ? 'Edit Teacher' : 'Register Teacher'}</h2>
              <button className="ad-modal-close" onClick={closeAllModals}>✕</button>
            </div>
            <form onSubmit={saveUser} autoComplete="off">
              {errors.form && <div style={formErrorStyle}>{errors.form}</div>}
              <label className="ad-field-label">Full Name</label>
              <input name="name" value={formData.name} onChange={handleInputChange} placeholder="e.g. Rohit Verma" required autoComplete="off" style={errors.name ? errorInputStyle : undefined} />
              {errors.name && <span style={errorTextStyle}>{errors.name}</span>}

              <label className="ad-field-label">Email</label>
              <input name="email_id" type="text" value={formData.email_id} onChange={handleInputChange} placeholder="e.g. rohit@example.com" required autoComplete="off" style={errors.email_id ? errorInputStyle : undefined} />
              {errors.email_id && <span style={errorTextStyle}>{errors.email_id}</span>}

              <label className="ad-field-label">Phone Number</label>
              <input name="phone_number" value={formData.phone_number} onChange={handleInputChange} placeholder="e.g. 9876543210" required autoComplete="off" style={errors.phone_number ? errorInputStyle : undefined} />
              {errors.phone_number && <span style={errorTextStyle}>{errors.phone_number}</span>}

              <div className="ad-modal-btns">
                <button type="button" className="ad-modal-cancel" onClick={closeAllModals}>Cancel</button>
                <button type="submit" className="ad-modal-save">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isCategoryModalOpen && (
        <div className="ad-overlay" onClick={closeAllModals}>
          <div className="ad-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ad-modal-header"><h2>Create Category</h2><button className="ad-modal-close" onClick={closeAllModals}>✕</button></div>
            <form onSubmit={saveCategory} autoComplete="off">
              {errors.form && <div style={formErrorStyle}>{errors.form}</div>}
              <label className="ad-field-label">Category Name</label>
              <input name="category" value={formData.category} onChange={handleInputChange} placeholder="e.g. Science" required autoComplete="off" style={errors.category ? errorInputStyle : undefined} />
              {errors.category && <span style={errorTextStyle}>{errors.category}</span>}
              <label className="ad-field-label">Subjects <span className="ad-optional">(comma separated)</span></label>
              <input name="subjects" value={formData.subjects} onChange={handleInputChange} placeholder="e.g. Physics, Chemistry, Biology" required autoComplete="off" style={errors.subjects ? errorInputStyle : undefined} />
              {errors.subjects && <span style={errorTextStyle}>{errors.subjects}</span>}
              <div className="ad-modal-btns">
                <button type="button" className="ad-modal-cancel" onClick={closeAllModals}>Cancel</button>
                <button type="submit" className="ad-modal-save">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isAddSubjectModalOpen && (
        <div className="ad-overlay" onClick={closeAllModals}>
          <div className="ad-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ad-modal-header">
              <div><h2>Add Subjects</h2><p className="ad-modal-sub">to &ldquo;{formData.targetCategory}&rdquo;</p></div>
              <button className="ad-modal-close" onClick={closeAllModals}>✕</button>
            </div>
            <form onSubmit={addsubjects} autoComplete="off">
              {errors.form && <div style={formErrorStyle}>{errors.form}</div>}
              <label className="ad-field-label">Subjects <span className="ad-optional">(comma separated)</span></label>
              <input name="subjects" value={formData.subjects} onChange={handleInputChange} placeholder="e.g. Algebra, Geometry" required autoComplete="off" style={errors.subjects ? errorInputStyle : undefined} />
              {errors.subjects && <span style={errorTextStyle}>{errors.subjects}</span>}
              <div className="ad-modal-btns">
                <button type="button" className="ad-modal-cancel" onClick={closeAllModals}>Cancel</button>
                <button type="submit" className="ad-modal-save">Add</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isForgotPasswordModalOpen && (
        <div className="ad-overlay" onClick={closeForgotModal}>
          <div className="ad-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ad-modal-header"><h2>Reset User Password</h2><button className="ad-modal-close" onClick={closeForgotModal}>✕</button></div>
            <form onSubmit={sendPasswordReset} autoComplete="off">
              {forgotMsg.text && <div style={forgotMsg.type === 'success' ? successStyle : formErrorStyle}>{forgotMsg.text}</div>}
              <label className="ad-field-label">Email Address</label>
              <input type="text" value={forgotEmail} onChange={(e) => { setForgotEmail(e.target.value.toLowerCase()); setForgotMsg({ type: '', text: '' }); }} placeholder="e.g. user@example.com" required autoComplete="off" />
              <p className="ad-forgot-hint">A password reset link will be emailed to this address.</p>
              <div className="ad-modal-btns">
                <button type="button" className="ad-modal-cancel" onClick={closeForgotModal}>Cancel</button>
                <button type="submit" className="ad-modal-save" disabled={forgotLoading}>{forgotLoading ? 'Sending…' : 'Send Reset Link'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}