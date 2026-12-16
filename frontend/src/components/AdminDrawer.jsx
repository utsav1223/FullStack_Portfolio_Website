import { useEffect, useState } from 'react';
import { X, Plus, Trash2, Save, Upload, Lock, LogOut, Eye, EyeOff, KeyRound, Bot, Inbox, Image, RotateCcw } from 'lucide-react';

const TOKEN_STORAGE_KEY = 'portfolio_admin_token';

const DEFAULT_BACKGROUND = {
  mode: 'scroll-frames',
  imageUrl: '',
  mobileImageUrl: '',
  gradientTop: '#08090d',
  gradientBottom: '#111524',
  overlayOpacity: 48,
  blurPx: 0,
};

const TABS = [
  { id: 'header', label: 'Header & Links' },
  { id: 'skills', label: 'Skills' },
  { id: 'projects', label: 'Projects' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'certifications', label: 'Certifications' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'custom', label: 'Custom Sections' },
  { id: 'background', label: 'Background' },
  { id: 'ai', label: 'AI Training' },
  { id: 'inquiries', label: 'Inbox' },
  { id: 'security', label: 'Password' },
];

const splitLines = (text) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

const splitComma = (text) =>
  text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

function TokenListField({
  items,
  mode = 'comma',
  multiline = false,
  resetKey,
  className,
  style,
  placeholder,
  onCommit,
}) {
  const joiner = mode === 'lines' ? '\n' : ', ';
  const parser = mode === 'lines' ? splitLines : splitComma;
  const [text, setText] = useState(() => (items || []).join(joiner));

  useEffect(() => {
    setText((items || []).join(joiner));
  }, [resetKey]);

  const handleChange = (e) => {
    const val = e.target.value;
    setText(val);
    onCommit(parser(val));
  };

  if (multiline || mode === 'lines') {
    return (
      <textarea
        className={className || 'textarea'}
        style={style}
        placeholder={placeholder}
        value={text}
        onChange={handleChange}
      />
    );
  }

  return (
    <input
      className={className || 'input'}
      style={style}
      placeholder={placeholder}
      value={text}
      onChange={handleChange}
    />
  );
}

export default function AdminDrawer({ open, portfolio, onClose, onSaved, onAiSaved }) {
  const [draft, setDraft] = useState(null);
  const [aiDraft, setAiDraft] = useState(null);
  const [activeTab, setActiveTab] = useState('header');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState({ message: '', error: false });
  const [newCategory, setNewCategory] = useState('');

  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_STORAGE_KEY) || '');
  const [unlocked, setUnlocked] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [inquiries, setInquiries] = useState([]);

  useEffect(() => {
    if (!open) return;
    if (portfolio) {
      const cloned = structuredClone(portfolio);
      if (!Array.isArray(cloned.educations) || cloned.educations.length === 0) {
        cloned.educations = cloned.education ? [{ id: 'edu-1', ...cloned.education }] : [];
      }
      if (!Array.isArray(cloned.customSections)) {
        cloned.customSections = [];
      }
      cloned.background = {
        ...DEFAULT_BACKGROUND,
        ...(cloned.background && typeof cloned.background === 'object' ? cloned.background : {}),
      };
      setDraft(cloned);
      setStatus({ message: '', error: false });
    }

    if (!token) {
      setUnlocked(false);
      return;
    }

    let cancelled = false;
    setCheckingAuth(true);
    fetch('/api/auth/verify', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!cancelled) {
          if (res.ok) {
            setUnlocked(true);
            fetch('/api/ai-knowledge', {
              headers: { Authorization: `Bearer ${token}` },
            })
              .then((r) => (r.ok ? r.json() : null))
              .then((k) => {
                if (!cancelled && k) setAiDraft(k);
              })
              .catch(() => {});
            fetch('/api/inquiries', {
              headers: { Authorization: `Bearer ${token}` },
            })
              .then((r) => (r.ok ? r.json() : null))
              .then((list) => {
                if (!cancelled && Array.isArray(list)) setInquiries(list);
              })
              .catch(() => {});
          } else {
            sessionStorage.removeItem(TOKEN_STORAGE_KEY);
            setToken('');
            setUnlocked(false);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setUnlocked(false);
      })
      .finally(() => {
        if (!cancelled) setCheckingAuth(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, portfolio, token]);

  if (!open || !draft) return null;

  const authHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  });

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Invalid password');
      sessionStorage.setItem(TOKEN_STORAGE_KEY, json.token);
      setToken(json.token);
      setUnlocked(true);
      setPasswordInput('');
      fetch('/api/ai-knowledge', {
        headers: { Authorization: `Bearer ${json.token}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((k) => {
          if (k) setAiDraft(k);
        })
        .catch(() => {});
      fetch('/api/inquiries', {
        headers: { Authorization: `Bearer ${json.token}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((list) => {
          if (Array.isArray(list)) setInquiries(list);
        })
        .catch(() => {});
    } catch (err) {
      setAuthError(err.message);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken('');
    setUnlocked(false);
    setStatus({ message: '', error: false });
  };

  const handleUnauthorized = () => {
    handleLogout();
    setAuthError('Session expired. Please enter your password again.');
  };

  const updateHeader = (field, value) => {
    setDraft((prev) => ({
      ...prev,
      header: { ...prev.header, [field]: value },
    }));
  };

  const updateBackground = (field, value) => {
    setDraft((prev) => ({
      ...prev,
      background: {
        ...DEFAULT_BACKGROUND,
        ...(prev.background || {}),
        [field]: value,
      },
    }));
  };

  const handleBackgroundUpload = async (field, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatus({ message: '', error: false });
    try {
      const dataBase64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/upload/project-image', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ fileName: file.name, dataBase64 }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Background image upload failed');
      setDraft((prev) => ({
        ...prev,
        background: {
          ...DEFAULT_BACKGROUND,
          ...(prev.background || {}),
          mode: 'custom-image',
          [field]: json.url,
        },
      }));
      setStatus({ message: 'Background image uploaded! Click Save Changes to apply live.', error: false });
    } catch (err) {
      setStatus({ message: err.message, error: true });
    } finally {
      setUploading(false);
    }
  };

  const updateLink = (key, field, value) => {
    setDraft((prev) => ({
      ...prev,
      header: {
        ...prev.header,
        links: {
          ...prev.header.links,
          [key]: { ...prev.header.links[key], [field]: value },
        },
      },
    }));
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatus({ message: '', error: false });

    try {
      const dataBase64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/upload/resume', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ fileName: file.name, dataBase64 }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Resume upload failed');

      updateHeader('resumeFileName', json.resumeFileName);
      setStatus({ message: `Uploaded ${json.resumeFileName}`, error: false });
    } catch (err) {
      setStatus({ message: err.message, error: true });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus({ message: '', error: false });
    try {
      const res = await fetch('/api/portfolio', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(draft),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save portfolio');
      onSaved(json);

      if (aiDraft) {
        const aiRes = await fetch('/api/ai-knowledge', {
          method: 'PUT',
          headers: authHeaders(),
          body: JSON.stringify(aiDraft),
        });
        if (aiRes.ok) {
          const aiJson = await aiRes.json();
          setAiDraft(aiJson);
          if (onAiSaved) onAiSaved(aiJson);
        }
      }

      setStatus({ message: 'Saved portfolio & AI knowledge!', error: false });
    } catch (err) {
      setStatus({ message: err.message, error: true });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setStatus({ message: '', error: false });
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (res.status === 401) {
        const json = await res.json();
        throw new Error(json.error || 'Unauthorized');
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update password');
      sessionStorage.setItem(TOKEN_STORAGE_KEY, json.token);
      setToken(json.token);
      setCurrentPassword('');
      setNewPassword('');
      setStatus({ message: 'Admin password updated!', error: false });
    } catch (err) {
      setStatus({ message: err.message, error: true });
    }
  };

  return (
    <div className="drawer-backdrop" role="dialog" aria-modal="true" aria-label="Manage Portfolio">
      <div className="drawer-panel">
        <div className="drawer-header">
          <div>
            <h2 className="drawer-title">Manage Portfolio Content</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {unlocked
                ? 'Authenticated admin session · Changes save to Node.js'
                : 'Protected admin workspace · Enter password to unlock'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
            {unlocked && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleLogout}
                title="Lock Manage Panel"
              >
                <LogOut size={14} />
                Lock
              </button>
            )}
            <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close editor">
              <X size={16} />
            </button>
          </div>
        </div>

        {!unlocked ? (
          <div className="drawer-body" style={{ justifyContent: 'center' }}>
            <form onSubmit={handleLogin} className="editor-card" style={{ maxWidth: 440, margin: '0 auto', width: '100%' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Lock size={18} color="var(--accent)" />
                <strong>Admin Authentication Required</strong>
              </div>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Only you can open and update your portfolio content, upload resumes, or add project images.
              </p>

              <div className="field">
                <label htmlFor="admin-password-input">Admin Password</label>
                <div style={{ display: 'flex', gap: '0.45rem' }}>
                  <input
                    id="admin-password-input"
                    type={showPassword ? 'text' : 'password'}
                    className="input"
                    placeholder="Enter admin password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    autoFocus
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="status-text error">{authError}</div>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                disabled={checkingAuth || !passwordInput}
              >
                <Lock size={14} />
                {checkingAuth ? 'Verifying...' : 'Unlock Manage Panel'}
              </button>
            </form>
          </div>
        ) : (
          <>
            <div className="drawer-tabs">
              {TABS.map((tab) => {
                const newCount =
                  tab.id === 'inquiries'
                    ? inquiries.filter((i) => i.status === 'new').length
                    : 0;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    className={`drawer-tab ${activeTab === tab.id ? 'active' : ''}`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    {tab.label}
                    {newCount > 0 ? ` (${newCount})` : ''}
                  </button>
                );
              })}
            </div>

            <div className="drawer-body">
              {activeTab === 'header' && (
                <>
                  <div className="form-grid">
                    <div className="field">
                      <label>Full Name</label>
                      <input
                        className="input"
                        value={draft.header.fullName}
                        onChange={(e) => updateHeader('fullName', e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Headline</label>
                      <input
                        className="input"
                        value={draft.header.headline}
                        onChange={(e) => updateHeader('headline', e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Phone</label>
                      <input
                        className="input"
                        value={draft.header.phone}
                        onChange={(e) => updateHeader('phone', e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Professional Email</label>
                      <input
                        className="input"
                        value={draft.header.email}
                        onChange={(e) => updateHeader('email', e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>City / State</label>
                      <input
                        className="input"
                        value={draft.header.location}
                        onChange={(e) => updateHeader('location', e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Availability Badge</label>
                      <input
                        className="input"
                        value={draft.header.availability}
                        onChange={(e) => updateHeader('availability', e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label>Short Bio Summary</label>
                    <textarea
                      className="textarea"
                      value={draft.header.summary}
                      onChange={(e) => updateHeader('summary', e.target.value)}
                    />
                  </div>

                  <div className="editor-card">
                    <div className="editor-card-head">
                      <strong>Resume PDF Upload</strong>
                      {draft.header.resumeFileName && (
                        <span style={{ fontSize: '0.8rem', color: 'var(--accent)' }}>
                          Current: {draft.header.resumeFileName}
                        </span>
                      )}
                    </div>
                    <label className="btn btn-sm" style={{ width: 'fit-content' }}>
                      <Upload size={14} />
                      {uploading ? 'Uploading...' : 'Upload PDF Resume'}
                      <input
                        type="file"
                        accept="application/pdf"
                        hidden
                        onChange={handleResumeUpload}
                      />
                    </label>
                  </div>

                  <div className="editor-card">
                    <strong>Proof Links (only active links with URLs are shown)</strong>
                    {Object.entries(draft.header.links || {}).map(([key, link]) => (
                      <div key={key} className="form-grid" style={{ alignItems: 'end' }}>
                        <div className="field">
                          <label>{link.label || key} URL</label>
                          <input
                            className="input"
                            placeholder="https://..."
                            value={link.url}
                            onChange={(e) => updateLink(key, 'url', e.target.value)}
                          />
                        </div>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.86rem', paddingBottom: '0.55rem' }}>
                          <input
                            type="checkbox"
                            checked={Boolean(link.active)}
                            onChange={(e) => updateLink(key, 'active', e.target.checked)}
                          />
                          Active on site
                        </label>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {activeTab === 'skills' && (
                <>
                  <div className="editor-card">
                    <div className="form-grid" style={{ alignItems: 'end' }}>
                      <div className="field">
                        <label>Add Skill Category</label>
                        <input
                          className="input"
                          placeholder="e.g. Testing & QA"
                          value={newCategory}
                          onChange={(e) => setNewCategory(e.target.value)}
                        />
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          const trimmed = newCategory.trim();
                          if (!trimmed || draft.skills[trimmed]) return;
                          setDraft((prev) => ({
                            ...prev,
                            skills: { ...prev.skills, [trimmed]: [] },
                          }));
                          setNewCategory('');
                        }}
                      >
                        <Plus size={14} />
                        Add Category
                      </button>
                    </div>
                  </div>

                  {Object.entries(draft.skills).map(([category, items]) => (
                    <div key={category} className="editor-card">
                      <div className="editor-card-head">
                        <strong>{category}</strong>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => {
                            setDraft((prev) => {
                              const next = { ...prev.skills };
                              delete next[category];
                              return { ...prev, skills: next };
                            });
                          }}
                        >
                          <Trash2 size={13} />
                          Remove
                        </button>
                      </div>
                      <div className="field">
                        <label>Comma-separated skills (bulk edit / paste)</label>
                        <TokenListField
                          multiline
                          mode="comma"
                          resetKey={`skill-${category}-${open}`}
                          items={items || []}
                          onCommit={(nextList) =>
                            setDraft((prev) => ({
                              ...prev,
                              skills: { ...prev.skills, [category]: nextList },
                            }))
                          }
                        />
                      </div>
                    </div>
                  ))}
                </>
              )}

              {activeTab === 'projects' && (
                <>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ width: 'fit-content' }}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        projects: [
                          ...prev.projects,
                          {
                            id: `proj-${Date.now()}`,
                            title: 'New Full-Stack Project',
                            subtitle: '',
                            overview: '',
                            imageUrl: '',
                            liveUrl: '',
                            githubUrl: '',
                            techStack: ['React', 'Node.js'],
                            highlights: ['Describe architecture, auth, database design, and deployment impact.'],
                          },
                        ],
                      }))
                    }
                  >
                    <Plus size={14} />
                    Add Project
                  </button>

                  {draft.projects.map((project, idx) => {
                    const updateProj = (field, value) => {
                      setDraft((prev) => {
                        const next = [...prev.projects];
                        next[idx] = { ...next[idx], [field]: value };
                        return { ...prev, projects: next };
                      });
                    };

                    return (
                      <div key={project.id || idx} className="editor-card">
                        <div className="editor-card-head">
                          <strong>Project #{idx + 1}</strong>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                projects: prev.projects.filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            <Trash2 size={13} />
                            Delete
                          </button>
                        </div>
                        <div className="form-grid">
                          <div className="field">
                            <label>Title</label>
                            <input
                              className="input"
                              value={project.title}
                              onChange={(e) => updateProj('title', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Subtitle</label>
                            <input
                              className="input"
                              value={project.subtitle || ''}
                              onChange={(e) => updateProj('subtitle', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Live Demo URL</label>
                            <input
                              className="input"
                              value={project.liveUrl || ''}
                              onChange={(e) => updateProj('liveUrl', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>GitHub URL</label>
                            <input
                              className="input"
                              value={project.githubUrl || ''}
                              onChange={(e) => updateProj('githubUrl', e.target.value)}
                            />
                          </div>
                        </div>
                        <div className="field">
                          <label>Card Cover Image URL (or upload)</label>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                            <input
                              className="input"
                              placeholder="https://... or /uploads/..."
                              value={project.imageUrl || ''}
                              onChange={(e) => updateProj('imageUrl', e.target.value)}
                            />
                            <label className="btn btn-sm" style={{ flexShrink: 0 }}>
                              <Upload size={13} />
                              Upload
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                hidden
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  try {
                                    const dataBase64 = await new Promise((resolve, reject) => {
                                      const r = new FileReader();
                                      r.onload = () => resolve(r.result);
                                      r.onerror = reject;
                                      r.readAsDataURL(file);
                                    });
                                    const res = await fetch('/api/upload/project-image', {
                                      method: 'POST',
                                      headers: authHeaders(),
                                      body: JSON.stringify({ fileName: file.name, dataBase64 }),
                                    });
                                    if (res.status === 401) {
                                      handleUnauthorized();
                                      return;
                                    }
                                    const json = await res.json();
                                    if (!res.ok) throw new Error(json.error || 'Upload failed');
                                    updateProj('imageUrl', json.url);
                                    setStatus({ message: 'Uploaded project cover image!', error: false });
                                  } catch (err) {
                                    setStatus({ message: err.message, error: true });
                                  }
                                }}
                              />
                            </label>
                          </div>
                        </div>
                        <div className="field">
                          <label>Detailed Overview (shown inside project popup modal)</label>
                          <textarea
                            className="textarea"
                            placeholder="Optional architecture breakdown shown when visitors click the project card..."
                            value={project.overview || ''}
                            onChange={(e) => updateProj('overview', e.target.value)}
                          />
                        </div>
                        <div className="field">
                          <label>Tech Stack (comma-separated)</label>
                          <TokenListField
                            mode="comma"
                            resetKey={`proj-tech-${project.id || idx}-${open}`}
                            items={project.techStack || []}
                            onCommit={(nextList) => updateProj('techStack', nextList)}
                          />
                        </div>
                        <div className="field">
                          <label>Impact Bullets (one per line, 3–4 recommended)</label>
                          <TokenListField
                            multiline
                            mode="lines"
                            style={{ minHeight: '115px' }}
                            resetKey={`proj-hl-${project.id || idx}-${open}`}
                            items={project.highlights || []}
                            onCommit={(nextList) => updateProj('highlights', nextList)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </>
              )}

              {activeTab === 'experience' && (
                <>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    Leave Experience empty to automatically hide the Experience section and give full focus to your Featured Projects.
                  </p>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ width: 'fit-content' }}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        experiences: [
                          ...prev.experiences,
                          {
                            id: `exp-${Date.now()}`,
                            projectName: 'New Project Contribution',
                            company: 'Company / Platform',
                            companyRole: 'Software Engineering Contributor',
                            role: 'Software Engineering Contributor',
                            duration: 'May 2026 – Jul 2026',
                            employmentType: 'Project-based Contract',
                            workMode: 'Remote',
                            year: '2026',
                            category: 'Software Engineering',
                            earningsAmount: '',
                            earningsNumeric: 0,
                            icon: 'terminal',
                            shortDescription: '',
                            description: '',
                            responsibilities: ['Built REST APIs and automated test suites.'],
                            skills: ['Node.js', 'React', 'Docker'],
                            achievement: '',
                          },
                        ],
                      }))
                    }
                  >
                    <Plus size={14} />
                    Add Experience
                  </button>

                  {draft.experiences.map((exp, idx) => {
                    const updateExp = (field, value) => {
                      setDraft((prev) => {
                        const next = [...prev.experiences];
                        next[idx] = { ...next[idx], [field]: value };
                        return { ...prev, experiences: next };
                      });
                    };

                    const resps = exp.responsibilities || exp.highlights || [];

                    return (
                      <div key={exp.id || idx} className="editor-card">
                        <div className="editor-card-head">
                          <strong>Experience #{idx + 1}</strong>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                experiences: prev.experiences.filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            <Trash2 size={13} />
                            Delete
                          </button>
                        </div>
                        <div className="form-grid">
                          <div className="field">
                            <label>Project Name</label>
                            <input
                              className="input"
                              value={exp.projectName || ''}
                              onChange={(e) => updateExp('projectName', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Role</label>
                            <input
                              className="input"
                              value={exp.role || ''}
                              onChange={(e) => updateExp('role', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Company / Platform</label>
                            <input
                              className="input"
                              value={exp.company || ''}
                              onChange={(e) => updateExp('company', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Duration</label>
                            <input
                              className="input"
                              value={exp.duration || ''}
                              onChange={(e) => updateExp('duration', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Employment Type</label>
                            <input
                              className="input"
                              value={exp.employmentType || ''}
                              onChange={(e) => updateExp('employmentType', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Work Mode</label>
                            <input
                              className="input"
                              value={exp.workMode || ''}
                              onChange={(e) => updateExp('workMode', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Category</label>
                            <input
                              className="input"
                              value={exp.category || ''}
                              onChange={(e) => updateExp('category', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Earnings Display (e.g. $650+ USD)</label>
                            <input
                              className="input"
                              value={exp.earningsAmount || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                const num = Number(val.replace(/[^0-9.]/g, '')) || 0;
                                updateExp('earningsAmount', val);
                                updateExp('earningsNumeric', num);
                              }}
                            />
                          </div>
                        </div>
                        <div className="field">
                          <label>Short Card Description</label>
                          <textarea
                            className="textarea"
                            value={exp.shortDescription || ''}
                            onChange={(e) => updateExp('shortDescription', e.target.value)}
                          />
                        </div>
                        <div className="field">
                          <label>Full Description</label>
                          <textarea
                            className="textarea"
                            value={exp.description || ''}
                            onChange={(e) => updateExp('description', e.target.value)}
                          />
                        </div>
                        <div className="field">
                          <label>Key Responsibilities (one per line)</label>
                          <TokenListField
                            multiline
                            mode="lines"
                            style={{ minHeight: '110px' }}
                            resetKey={`exp-resp-${exp.id || idx}-${open}`}
                            items={resps}
                            onCommit={(nextList) => updateExp('responsibilities', nextList)}
                          />
                        </div>
                        <div className="field">
                          <label>Technologies &amp; Skills (comma-separated)</label>
                          <TokenListField
                            mode="comma"
                            resetKey={`exp-skills-${exp.id || idx}-${open}`}
                            items={exp.skills || []}
                            onCommit={(nextList) => updateExp('skills', nextList)}
                          />
                        </div>
                        <div className="field">
                          <label>Achievement Note</label>
                          <input
                            className="input"
                            value={exp.achievement || ''}
                            onChange={(e) => updateExp('achievement', e.target.value)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </>
              )}

              {activeTab === 'education' && (
                <>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ width: 'fit-content' }}
                    onClick={() =>
                      setDraft((prev) => {
                        const nextList = [
                          ...(prev.educations || []),
                          {
                            id: `edu-${Date.now()}`,
                            degree: 'New Degree / Course',
                            college: 'Institution Name',
                            graduationYear: '2027',
                            cgpa: '',
                            showCgpa: true,
                            coreSubjects: [],
                          },
                        ];
                        return {
                          ...prev,
                          educations: nextList,
                          education: nextList[0] || prev.education,
                        };
                      })
                    }
                  >
                    <Plus size={14} />
                    Add Education
                  </button>

                  {(draft.educations || []).map((edu, idx) => {
                    const updateEdu = (field, value) => {
                      setDraft((prev) => {
                        const nextList = [...(prev.educations || [])];
                        nextList[idx] = { ...nextList[idx], [field]: value };
                        return {
                          ...prev,
                          educations: nextList,
                          education: nextList[0] || prev.education,
                        };
                      });
                    };

                    return (
                      <div key={edu.id || idx} className="editor-card">
                        <div className="editor-card-head">
                          <strong>Education #{idx + 1}</strong>
                          {(draft.educations || []).length > 1 && (
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              onClick={() =>
                                setDraft((prev) => {
                                  const nextList = (prev.educations || []).filter((_, i) => i !== idx);
                                  return {
                                    ...prev,
                                    educations: nextList,
                                    education: nextList[0] || prev.education,
                                  };
                                })
                              }
                            >
                              <Trash2 size={13} />
                              Delete
                            </button>
                          )}
                        </div>

                        <div className="form-grid">
                          <div className="field">
                            <label>Degree / Qualification</label>
                            <input
                              className="input"
                              value={edu.degree || ''}
                              onChange={(e) => updateEdu('degree', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>College / School Name</label>
                            <input
                              className="input"
                              value={edu.college || ''}
                              onChange={(e) => updateEdu('college', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Graduation Year / Duration</label>
                            <input
                              className="input"
                              value={edu.graduationYear || ''}
                              onChange={(e) => updateEdu('graduationYear', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>CGPA / Percentage</label>
                            <input
                              className="input"
                              value={edu.cgpa || ''}
                              onChange={(e) => updateEdu('cgpa', e.target.value)}
                            />
                          </div>
                        </div>

                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.86rem' }}>
                          <input
                            type="checkbox"
                            checked={Boolean(edu.showCgpa)}
                            onChange={(e) => updateEdu('showCgpa', e.target.checked)}
                          />
                          Display CGPA / Score on portfolio
                        </label>

                        <div className="field">
                          <label>Core Subjects (one per line)</label>
                          <TokenListField
                            multiline
                            mode="lines"
                            resetKey={`edu-subj-${edu.id || idx}-${open}`}
                            items={edu.coreSubjects || []}
                            onCommit={(nextList) => updateEdu('coreSubjects', nextList)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </>
              )}

              {activeTab === 'certifications' && (
                <>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ width: 'fit-content' }}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        certifications: [
                          ...(prev.certifications || []),
                          {
                            id: `cert-${Date.now()}`,
                            title: 'New Certification',
                            issuer: 'Issuing Organization',
                            date: '2026',
                            credentialId: '',
                            url: '',
                          },
                        ],
                      }))
                    }
                  >
                    <Plus size={14} />
                    Add Certification
                  </button>

                  {(draft.certifications || []).map((cert, idx) => {
                    const updateCert = (field, value) => {
                      setDraft((prev) => {
                        const next = [...(prev.certifications || [])];
                        next[idx] = { ...next[idx], [field]: value };
                        return { ...prev, certifications: next };
                      });
                    };

                    return (
                      <div key={cert.id || idx} className="editor-card">
                        <div className="editor-card-head">
                          <strong>Certification #{idx + 1}</strong>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                certifications: (prev.certifications || []).filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            <Trash2 size={13} />
                            Delete
                          </button>
                        </div>
                        <div className="form-grid">
                          <div className="field">
                            <label>Certification Title</label>
                            <input
                              className="input"
                              value={cert.title}
                              onChange={(e) => updateCert('title', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Issuer</label>
                            <input
                              className="input"
                              value={cert.issuer || ''}
                              onChange={(e) => updateCert('issuer', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Year / Date</label>
                            <input
                              className="input"
                              value={cert.date || ''}
                              onChange={(e) => updateCert('date', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Credential ID</label>
                            <input
                              className="input"
                              value={cert.credentialId || ''}
                              onChange={(e) => updateCert('credentialId', e.target.value)}
                            />
                          </div>
                        </div>
                        <div className="field">
                          <label>Verification URL</label>
                          <input
                            className="input"
                            placeholder="https://..."
                            value={cert.url || ''}
                            onChange={(e) => updateCert('url', e.target.value)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </>
              )}

              {activeTab === 'achievements' && (
                <>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ width: 'fit-content' }}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        achievements: [
                          ...prev.achievements,
                          {
                            id: `ach-${Date.now()}`,
                            category: 'Hackathon',
                            title: 'New Achievement',
                            metric: 'Finalist',
                            description: '',
                            url: '',
                          },
                        ],
                      }))
                    }
                  >
                    <Plus size={14} />
                    Add Achievement
                  </button>

                  {draft.achievements.map((item, idx) => {
                    const updateAch = (field, value) => {
                      setDraft((prev) => {
                        const next = [...prev.achievements];
                        next[idx] = { ...next[idx], [field]: value };
                        return { ...prev, achievements: next };
                      });
                    };

                    return (
                      <div key={item.id || idx} className="editor-card">
                        <div className="editor-card-head">
                          <strong>Achievement #{idx + 1}</strong>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                achievements: prev.achievements.filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            <Trash2 size={13} />
                            Delete
                          </button>
                        </div>
                        <div className="form-grid">
                          <div className="field">
                            <label>Category</label>
                            <input
                              className="input"
                              value={item.category}
                              onChange={(e) => updateAch('category', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Metric / Badge</label>
                            <input
                              className="input"
                              value={item.metric || ''}
                              onChange={(e) => updateAch('metric', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Title</label>
                            <input
                              className="input"
                              value={item.title}
                              onChange={(e) => updateAch('title', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Profile / Verification URL</label>
                            <input
                              className="input"
                              value={item.url || ''}
                              onChange={(e) => updateAch('url', e.target.value)}
                            />
                          </div>
                        </div>
                        <div className="field">
                          <label>Description</label>
                          <textarea
                            className="textarea"
                            value={item.description || ''}
                            onChange={(e) => updateAch('description', e.target.value)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </>
              )}

              {activeTab === 'custom' && (
                <>
                  <div className="editor-card" style={{ borderColor: 'var(--accent-border)' }}>
                    <strong>Dynamic Custom Sections Builder</strong>
                    <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      Create new sections (like Hackathons, Open Source, Publications, or Volunteering) right from here without writing code. Choose Showcase Cards (like Projects) or Transparent Grid (like Achievements), and optionally show them in the navbar.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: 'fit-content' }}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        customSections: [
                          ...(prev.customSections || []),
                          {
                            id: `sec-${Date.now()}`,
                            title: 'New Custom Section',
                            navLabel: 'Highlights',
                            eyebrow: 'Additional Work',
                            subtitle: 'Describe what this section showcases.',
                            layout: 'cards',
                            showInNav: true,
                            items: [
                              {
                                id: `item-${Date.now()}`,
                                category: 'Featured',
                                badge: '#01',
                                title: 'Sample Item Title',
                                subtitle: 'Organization or short tagline',
                                description: 'Add a concise overview of this item.',
                                imageUrl: '',
                                tags: ['React', 'Node.js'],
                                bullets: ['Add key highlights or details here.'],
                                linkLabel: 'View Details',
                                linkUrl: '',
                              },
                            ],
                          },
                        ],
                      }))
                    }
                  >
                    <Plus size={14} />
                    Create New Section
                  </button>

                  {(draft.customSections || []).map((section, sIdx) => {
                    const updateSec = (field, value) => {
                      setDraft((prev) => {
                        const next = [...(prev.customSections || [])];
                        next[sIdx] = { ...next[sIdx], [field]: value };
                        return { ...prev, customSections: next };
                      });
                    };

                    const updateSecItem = (iIdx, field, value) => {
                      setDraft((prev) => {
                        const next = [...(prev.customSections || [])];
                        const items = [...(next[sIdx].items || [])];
                        items[iIdx] = { ...items[iIdx], [field]: value };
                        next[sIdx] = { ...next[sIdx], items };
                        return { ...prev, customSections: next };
                      });
                    };

                    return (
                      <div key={section.id || sIdx} className="editor-card" style={{ borderColor: 'var(--border-strong)' }}>
                        <div className="editor-card-head">
                          <strong>Section #{sIdx + 1}: {section.title || 'Untitled'}</strong>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                customSections: (prev.customSections || []).filter((_, i) => i !== sIdx),
                              }))
                            }
                          >
                            <Trash2 size={13} />
                            Delete Section
                          </button>
                        </div>

                        <div className="form-grid">
                          <div className="field">
                            <label>Section Heading</label>
                            <input
                              className="input"
                              value={section.title || ''}
                              onChange={(e) => updateSec('title', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Navbar Link Label</label>
                            <input
                              className="input"
                              placeholder="Short label for navbar"
                              value={section.navLabel || ''}
                              onChange={(e) => updateSec('navLabel', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Eyebrow Label</label>
                            <input
                              className="input"
                              value={section.eyebrow || ''}
                              onChange={(e) => updateSec('eyebrow', e.target.value)}
                            />
                          </div>
                          <div className="field">
                            <label>Layout Style</label>
                            <select
                              className="select"
                              value={section.layout || 'cards'}
                              onChange={(e) => updateSec('layout', e.target.value)}
                            >
                              <option value="cards">Showcase Cards (like Projects)</option>
                              <option value="rows">Transparent Grid (like Achievements)</option>
                            </select>
                          </div>
                        </div>

                        <div className="field">
                          <label>Section Subtitle</label>
                          <input
                            className="input"
                            value={section.subtitle || ''}
                            onChange={(e) => updateSec('subtitle', e.target.value)}
                          />
                        </div>

                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.86rem' }}>
                          <input
                            type="checkbox"
                            checked={section.showInNav !== false}
                            onChange={(e) => updateSec('showInNav', e.target.checked)}
                          />
                          Show link in top navigation &amp; footer
                        </label>

                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ width: 'fit-content' }}
                          onClick={() =>
                            updateSec('items', [
                              ...(section.items || []),
                              {
                                id: `item-${Date.now()}`,
                                category: 'Highlight',
                                badge: '',
                                title: 'New Item',
                                subtitle: '',
                                description: '',
                                imageUrl: '',
                                tags: [],
                                bullets: [],
                                linkLabel: 'View Link',
                                linkUrl: '',
                              },
                            ])
                          }
                        >
                          <Plus size={13} />
                          Add Item to &ldquo;{section.title || 'Section'}&rdquo;
                        </button>

                        {(section.items || []).map((item, iIdx) => (
                          <div key={item.id || iIdx} className="editor-card">
                            <div className="editor-card-head">
                              <strong>Item #{iIdx + 1}</strong>
                              <button
                                type="button"
                                className="btn btn-sm btn-danger"
                                onClick={() =>
                                  updateSec(
                                    'items',
                                    (section.items || []).filter((_, i) => i !== iIdx)
                                  )
                                }
                              >
                                <Trash2 size={13} />
                                Remove Item
                              </button>
                            </div>

                            <div className="form-grid">
                              <div className="field">
                                <label>Item Title</label>
                                <input
                                  className="input"
                                  value={item.title || ''}
                                  onChange={(e) => updateSecItem(iIdx, 'title', e.target.value)}
                                />
                              </div>
                              <div className="field">
                                <label>Subtitle</label>
                                <input
                                  className="input"
                                  value={item.subtitle || ''}
                                  onChange={(e) => updateSecItem(iIdx, 'subtitle', e.target.value)}
                                />
                              </div>
                              <div className="field">
                                <label>Category</label>
                                <input
                                  className="input"
                                  value={item.category || ''}
                                  onChange={(e) => updateSecItem(iIdx, 'category', e.target.value)}
                                />
                              </div>
                              <div className="field">
                                <label>Badge / Metric</label>
                                <input
                                  className="input"
                                  placeholder="e.g. Winner / 2026"
                                  value={item.badge || ''}
                                  onChange={(e) => updateSecItem(iIdx, 'badge', e.target.value)}
                                />
                              </div>
                              <div className="field">
                                <label>Link Label</label>
                                <input
                                  className="input"
                                  value={item.linkLabel || ''}
                                  onChange={(e) => updateSecItem(iIdx, 'linkLabel', e.target.value)}
                                />
                              </div>
                              <div className="field">
                                <label>Link URL</label>
                                <input
                                  className="input"
                                  placeholder="https://..."
                                  value={item.linkUrl || ''}
                                  onChange={(e) => updateSecItem(iIdx, 'linkUrl', e.target.value)}
                                />
                              </div>
                            </div>

                            {section.layout === 'cards' && (
                              <div className="field">
                                <label>Cover Image URL (or upload)</label>
                                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                  <input
                                    className="input"
                                    placeholder="https://..."
                                    value={item.imageUrl || ''}
                                    onChange={(e) => updateSecItem(iIdx, 'imageUrl', e.target.value)}
                                  />
                                  <label className="btn btn-sm" style={{ flexShrink: 0 }}>
                                    <Upload size={13} />
                                    Upload
                                    <input
                                      type="file"
                                      accept="image/png,image/jpeg,image/webp"
                                      hidden
                                      onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        try {
                                          const dataBase64 = await new Promise((resolve, reject) => {
                                            const r = new FileReader();
                                            r.onload = () => resolve(r.result);
                                            r.onerror = reject;
                                            r.readAsDataURL(file);
                                          });
                                          const res = await fetch('/api/upload/project-image', {
                                            method: 'POST',
                                            headers: authHeaders(),
                                            body: JSON.stringify({ fileName: file.name, dataBase64 }),
                                          });
                                          if (res.status === 401) {
                                            handleUnauthorized();
                                            return;
                                          }
                                          const json = await res.json();
                                          if (!res.ok) throw new Error(json.error || 'Upload failed');
                                          updateSecItem(iIdx, 'imageUrl', json.url);
                                          setStatus({ message: 'Uploaded item cover image!', error: false });
                                        } catch (err) {
                                          setStatus({ message: err.message, error: true });
                                        }
                                      }}
                                    />
                                  </label>
                                </div>
                              </div>
                            )}

                            <div className="field">
                              <label>Description</label>
                              <textarea
                                className="textarea"
                                value={item.description || ''}
                                onChange={(e) => updateSecItem(iIdx, 'description', e.target.value)}
                              />
                            </div>

                            <div className="field">
                              <label>Tags / Tech Stack (comma-separated)</label>
                              <TokenListField
                                mode="comma"
                                resetKey={`custom-tags-${item.id || iIdx}-${open}`}
                                items={item.tags || []}
                                onCommit={(nextTags) => updateSecItem(iIdx, 'tags', nextTags)}
                              />
                            </div>

                            <div className="field">
                              <label>Bullets / Highlights (one per line)</label>
                              <TokenListField
                                multiline
                                mode="lines"
                                resetKey={`custom-bullets-${item.id || iIdx}-${open}`}
                                items={item.bullets || []}
                                onCommit={(nextBullets) => updateSecItem(iIdx, 'bullets', nextBullets)}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </>
              )}

              {activeTab === 'ai' && aiDraft && (
                <>
                  <div className="editor-card" style={{ borderColor: 'var(--accent-border)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                      <Bot size={16} color="var(--accent)" />
                      <strong>Full-Stack AI Knowledge Base</strong>
                    </div>
                    <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      Your AI Assistant automatically syncs with everything in Skills, Experience, Projects, Education, Certifications &amp; Achievements. Add custom notes below to teach it extra details, new skills, or interview talking points.
                    </p>
                  </div>

                  <div className="editor-card">
                    <div className="form-grid">
                      <div className="field">
                        <label>Assistant Name</label>
                        <input
                          className="input"
                          value={aiDraft.assistantName || ''}
                          onChange={(e) =>
                            setAiDraft((prev) => ({ ...prev, assistantName: e.target.value }))
                          }
                        />
                      </div>
                      <div className="field">
                        <label>Subtitle / Tagline</label>
                        <input
                          className="input"
                          value={aiDraft.tagline || ''}
                          onChange={(e) =>
                            setAiDraft((prev) => ({ ...prev, tagline: e.target.value }))
                          }
                        />
                      </div>
                    </div>

                    <div className="field">
                      <label>Custom Instructions / Persona</label>
                      <textarea
                        className="textarea"
                        value={aiDraft.customInstructions || ''}
                        onChange={(e) =>
                          setAiDraft((prev) => ({ ...prev, customInstructions: e.target.value }))
                        }
                      />
                    </div>

                    <div className="field">
                      <label>Suggested Starter Prompts (one per line, shown to visitors)</label>
                      <TokenListField
                        multiline
                        mode="lines"
                        resetKey={`ai-prompts-${open}-${Boolean(aiDraft)}`}
                        items={aiDraft.starterPrompts || []}
                        onCommit={(nextList) =>
                          setAiDraft((prev) => ({ ...prev, starterPrompts: nextList }))
                        }
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ width: 'fit-content' }}
                    onClick={() =>
                      setAiDraft((prev) => ({
                        ...prev,
                        knowledgeEntries: [
                          ...(prev.knowledgeEntries || []),
                          {
                            id: `know-${Date.now()}`,
                            category: 'Skill',
                            topic: 'New Taught Topic',
                            content: '',
                          },
                        ],
                      }))
                    }
                  >
                    <Plus size={14} />
                    Teach AI New Knowledge
                  </button>

                  {(aiDraft.knowledgeEntries || []).map((entry, idx) => {
                    const updateEntry = (field, value) => {
                      setAiDraft((prev) => {
                        const next = [...(prev.knowledgeEntries || [])];
                        next[idx] = { ...next[idx], [field]: value };
                        return { ...prev, knowledgeEntries: next };
                      });
                    };

                    return (
                      <div key={entry.id || idx} className="editor-card">
                        <div className="editor-card-head">
                          <strong>Knowledge #{idx + 1}</strong>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() =>
                              setAiDraft((prev) => ({
                                ...prev,
                                knowledgeEntries: (prev.knowledgeEntries || []).filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            <Trash2 size={13} />
                            Delete
                          </button>
                        </div>
                        <div className="form-grid">
                          <div className="field">
                            <label>Category</label>
                            <select
                              className="select"
                              value={entry.category || 'General'}
                              onChange={(e) => updateEntry('category', e.target.value)}
                            >
                              <option value="Skill">Skill</option>
                              <option value="Experience">Experience</option>
                              <option value="Project">Project</option>
                              <option value="Recruiter FAQ">Recruiter FAQ</option>
                              <option value="General">General</option>
                            </select>
                          </div>
                          <div className="field">
                            <label>Topic / Title</label>
                            <input
                              className="input"
                              placeholder="e.g. Redis Caching Experience"
                              value={entry.topic || ''}
                              onChange={(e) => updateEntry('topic', e.target.value)}
                            />
                          </div>
                        </div>
                        <div className="field">
                          <label>Knowledge Details (what the AI should answer)</label>
                          <textarea
                            className="textarea"
                            placeholder="Write the exact facts, tech details, or FAQ answer you want the AI to know..."
                            value={entry.content || ''}
                            onChange={(e) => updateEntry('content', e.target.value)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </>
              )}

              {activeTab === 'inquiries' && (
                <>
                  <div className="editor-card">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Inbox size={16} color="var(--accent)" />
                        <strong>Recruiter Meetings, Calls &amp; Emails ({inquiries.length})</strong>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={async () => {
                          const res = await fetch('/api/inquiries', {
                            headers: { Authorization: `Bearer ${token}` },
                          });
                          if (res.ok) setInquiries(await res.json());
                        }}
                      >
                        Refresh
                      </button>
                    </div>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      Every meeting, callback request, and message confirmed through Byte AI is saved here automatically.
                    </p>
                  </div>

                  {inquiries.length === 0 ? (
                    <div className="editor-card">
                      <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        No recruiter inquiries yet. Visitors can book meetings, request calls, or email you directly via Byte AI.
                      </p>
                    </div>
                  ) : (
                    inquiries.map((item) => (
                      <div key={item.id} className="editor-card">
                        <div className="editor-card-head" style={{ flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <strong>{item.name}</strong>
                            {item.company && (
                              <span className="cert-badge" style={{ fontSize: '0.72rem' }}>
                                {item.company}
                              </span>
                            )}
                            <span
                              className="cert-badge"
                              style={{ fontSize: '0.72rem', textTransform: 'uppercase' }}
                            >
                              {item.type}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <select
                              className="select"
                              style={{ width: 'auto', padding: '0.3rem 0.6rem', fontSize: '0.78rem' }}
                              value={item.status || 'new'}
                              onChange={async (e) => {
                                const nextStatus = e.target.value;
                                const res = await fetch(`/api/inquiries/${encodeURIComponent(item.id)}`, {
                                  method: 'PATCH',
                                  headers: authHeaders(),
                                  body: JSON.stringify({ status: nextStatus }),
                                });
                                if (res.ok) {
                                  const updated = await res.json();
                                  setInquiries((prev) =>
                                    prev.map((row) => (row.id === item.id ? updated : row))
                                  );
                                }
                              }}
                            >
                              <option value="new">New</option>
                              <option value="scheduled">Scheduled</option>
                              <option value="contacted">Contacted</option>
                              <option value="archived">Archived</option>
                            </select>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              onClick={async () => {
                                const res = await fetch(`/api/inquiries/${encodeURIComponent(item.id)}`, {
                                  method: 'DELETE',
                                  headers: { Authorization: `Bearer ${token}` },
                                });
                                if (res.ok) {
                                  setInquiries((prev) => prev.filter((row) => row.id !== item.id));
                                }
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                          {item.email && <span>Email: {item.email}</span>}
                          {item.phone && <span>Phone: {item.phone}</span>}
                          {(item.preferredDate || item.preferredTime) && (
                            <span>
                              Slot: {item.preferredDate || 'Flexible'} {item.preferredTime || ''} ({item.timezone || 'IST'})
                            </span>
                          )}
                        </div>

                        {item.topic && (
                          <p style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>{item.topic}</p>
                        )}

                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          <span>DB: Saved</span>
                          <span>Email: {item.delivery?.email?.sent ? `Sent (${item.delivery.email.provider})` : 'Not sent'}</span>
                          <span>Calendar: {item.delivery?.calendar?.booked ? `Booked (${item.delivery.calendar.provider})` : 'Not booked'}</span>
                          <span>SMS: {item.delivery?.sms?.sent ? 'Sent' : 'Not sent'}</span>
                          <span>Telegram: {item.delivery?.telegram?.sent ? 'Sent' : 'Not sent'}</span>
                          {item.createdAt && <span>At: {new Date(item.createdAt).toLocaleString()}</span>}
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}

              {activeTab === 'background' && (() => {
                const bg = { ...DEFAULT_BACKGROUND, ...(draft.background || {}) };
                return (
                  <>
                    <div className="editor-card" style={{ borderColor: 'var(--accent-border)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Image size={16} color="var(--accent)" />
                          <strong>Website Background Studio</strong>
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              background: { ...DEFAULT_BACKGROUND },
                            }))
                          }
                        >
                          <RotateCcw size={13} />
                          Reset Default
                        </button>
                      </div>
                      <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                        Switch between your animated portrait scroll sequence, a custom uploaded background photo (desktop &amp; phone), or a clean studio gradient, and tune text contrast scrim.
                      </p>

                      <div className="field">
                        <label>Background Mode</label>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.5rem' }}>
                          {[
                            { id: 'scroll-frames', title: 'Portrait Sequence', desc: 'Animated 3D scroll frames' },
                            { id: 'custom-image', title: 'Custom Photo', desc: 'Upload or paste HTTPS URL' },
                            { id: 'studio-gradient', title: 'Studio Gradient', desc: 'Minimal solid editorial glow' },
                          ].map((option) => {
                            const active = bg.mode === option.id;
                            return (
                              <button
                                key={option.id}
                                type="button"
                                className="btn"
                                onClick={() => updateBackground('mode', option.id)}
                                style={{
                                  flexDirection: 'column',
                                  alignItems: 'flex-start',
                                  gap: '0.2rem',
                                  padding: '0.65rem 0.8rem',
                                  borderRadius: '12px',
                                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                                  background: active ? 'var(--accent-soft)' : 'rgba(255,255,255,0.03)',
                                  textAlign: 'left',
                                }}
                              >
                                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                  {option.title}
                                </span>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                  {option.desc}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {bg.mode === 'custom-image' && (
                      <div className="editor-card">
                        <strong>Custom Background Images</strong>
                        <div className="field">
                          <label>Desktop / Landscape Photo (HTTPS URL or Upload)</label>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                            <input
                              className="input"
                              style={{ flex: '1 1 200px' }}
                              placeholder="https://... or /uploads/..."
                              value={bg.imageUrl || ''}
                              onChange={(e) => updateBackground('imageUrl', e.target.value)}
                            />
                            <label className="btn btn-sm" style={{ flexShrink: 0 }}>
                              <Upload size={13} />
                              {uploading ? 'Uploading...' : 'Upload Desktop'}
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                hidden
                                onChange={(e) => handleBackgroundUpload('imageUrl', e)}
                              />
                            </label>
                            {bg.imageUrl && (
                              <button
                                type="button"
                                className="btn btn-sm btn-danger"
                                onClick={() => updateBackground('imageUrl', '')}
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="field">
                          <label>Mobile / Portrait Photo (Optional — defaults to Desktop photo)</label>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                            <input
                              className="input"
                              style={{ flex: '1 1 200px' }}
                              placeholder="https://... or /uploads/..."
                              value={bg.mobileImageUrl || ''}
                              onChange={(e) => updateBackground('mobileImageUrl', e.target.value)}
                            />
                            <label className="btn btn-sm" style={{ flexShrink: 0 }}>
                              <Upload size={13} />
                              {uploading ? 'Uploading...' : 'Upload Mobile'}
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                hidden
                                onChange={(e) => handleBackgroundUpload('mobileImageUrl', e)}
                              />
                            </label>
                            {bg.mobileImageUrl && (
                              <button
                                type="button"
                                className="btn btn-sm btn-danger"
                                onClick={() => updateBackground('mobileImageUrl', '')}
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>

                        {(bg.imageUrl || bg.mobileImageUrl) && (
                          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                            {bg.imageUrl && (
                              <div style={{ flex: '1 1 160px' }}>
                                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '0.3rem' }}>
                                  Desktop Preview
                                </div>
                                <img
                                  src={bg.imageUrl}
                                  alt="Desktop background preview"
                                  style={{ width: '100%', height: 110, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--border)' }}
                                />
                              </div>
                            )}
                            {bg.mobileImageUrl && (
                              <div style={{ width: 100 }}>
                                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '0.3rem' }}>
                                  Phone Preview
                                </div>
                                <img
                                  src={bg.mobileImageUrl}
                                  alt="Mobile background preview"
                                  style={{ width: '100%', height: 110, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--border)' }}
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {bg.mode === 'studio-gradient' && (
                      <div className="editor-card">
                        <strong>Studio Gradient Colors</strong>
                        <div className="form-grid">
                          <div className="field">
                            <label>Top Gradient Color</label>
                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                              <input
                                type="color"
                                value={bg.gradientTop}
                                onChange={(e) => updateBackground('gradientTop', e.target.value)}
                                style={{ width: 42, height: 36, borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', cursor: 'pointer' }}
                              />
                              <input
                                className="input"
                                value={bg.gradientTop}
                                onChange={(e) => updateBackground('gradientTop', e.target.value)}
                              />
                            </div>
                          </div>
                          <div className="field">
                            <label>Bottom Gradient Color</label>
                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                              <input
                                type="color"
                                value={bg.gradientBottom}
                                onChange={(e) => updateBackground('gradientBottom', e.target.value)}
                                style={{ width: 42, height: 36, borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', cursor: 'pointer' }}
                              />
                              <input
                                className="input"
                                value={bg.gradientBottom}
                                onChange={(e) => updateBackground('gradientBottom', e.target.value)}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="editor-card">
                      <strong>Readability &amp; Depth Tuning</strong>
                      <div className="form-grid">
                        <div className="field">
                          <label>Backdrop Scrim Darkness: {bg.overlayOpacity}%</label>
                          <input
                            type="range"
                            min={0}
                            max={90}
                            step={2}
                            value={bg.overlayOpacity}
                            onChange={(e) => updateBackground('overlayOpacity', Number(e.target.value))}
                            style={{ accentColor: 'var(--accent)', width: '100%' }}
                          />
                        </div>
                        <div className="field">
                          <label>Background Blur: {bg.blurPx}px</label>
                          <input
                            type="range"
                            min={0}
                            max={16}
                            step={1}
                            value={bg.blurPx}
                            onChange={(e) => updateBackground('blurPx', Number(e.target.value))}
                            style={{ accentColor: 'var(--accent)', width: '100%' }}
                          />
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}

              {activeTab === 'security' && (
                <form onSubmit={handleChangePassword} className="editor-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <KeyRound size={16} color="var(--accent)" />
                    <strong>Change Admin Password</strong>
                  </div>
                  <div className="form-grid">
                    <div className="field">
                      <label>Current Password</label>
                      <input
                        type="password"
                        className="input"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label>New Password (min 10 chars)</label>
                      <input
                        type="password"
                        className="input"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        minLength={10}
                        maxLength={128}
                        required
                      />
                    </div>
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm" style={{ width: 'fit-content' }}>
                    Update Password
                  </button>
                </form>
              )}
            </div>

            <div className="drawer-footer">
              <span className={`status-text ${status.error ? 'error' : ''}`}>
                {status.message}
              </span>
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button type="button" className="btn btn-sm" onClick={onClose}>
                  Close
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={saving}
                  onClick={handleSave}
                >
                  <Save size={14} />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
