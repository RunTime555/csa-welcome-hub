import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  PlusCircle,
  Upload,
  Trash2,
  Edit3,
  Lock,
  Unlock,
  MessageSquare,
  LogOut
} from 'lucide-react';
import {
  createAdminProject,
  deleteAdminProject,
  fetchAdminOverview,
  saveAdminPasscode,
  updateAdminProject,
  updateAdminSettings,
  verifyAdminPasscode
} from '../api.js';

const CATEGORIES = ['Software & AI', 'VR & Gaming', 'IoT & Hardware', 'Web & Mobile', 'Other'];

export default function AdminTab({
  isAdmin,
  projects,
  nextProjectCode,
  onAdminChanged,
  onProjectsMutated,
  notify
}) {
  const [passcode, setPasscode] = useState('');
  const [verifying, setVerifying] = useState(false);

  const [studentNames, setStudentNames] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [overview, setOverview] = useState(null);

  async function loadOverview() {
    try {
      const data = await fetchAdminOverview();
      setOverview(data);
    } catch {
      // Ignore if not yet admin
    }
  }

  useEffect(() => {
    if (isAdmin) {
      loadOverview();
    }
  }, [isAdmin, projects.length]);

  async function handleUnlock(e) {
    e.preventDefault();
    if (!passcode.trim()) return;
    setVerifying(true);
    try {
      await verifyAdminPasscode(passcode.trim());
      saveAdminPasscode(passcode.trim());
      setPasscode('');
      onAdminChanged(true);
      notify('Admin Panel unlocked!');
    } catch (err) {
      notify(err.message || 'Invalid admin passcode');
    } finally {
      setVerifying(false);
    }
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  function startEdit(project) {
    setEditingId(project.id);
    setStudentNames(project.studentNames);
    setTitle(project.title);
    setCategory(project.category || CATEGORIES[0]);
    setDescription(project.description);
    setPhotoFile(null);
    setPhotoPreview(project.photoUrl);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetForm() {
    setEditingId(null);
    setStudentNames('');
    setTitle('');
    setCategory(CATEGORIES[0]);
    setDescription('');
    setPhotoFile(null);
    setPhotoPreview('');
  }

  async function handleSubmitProject(e) {
    e.preventDefault();
    if (!studentNames.trim() || !title.trim() || !description.trim()) {
      notify('Please fill student name(s), project title, and description.');
      return;
    }
    if (!editingId && !photoFile) {
      notify('Please upload a project photo.');
      return;
    }

    const fd = new FormData();
    fd.append('studentNames', studentNames.trim());
    fd.append('title', title.trim());
    fd.append('category', category);
    fd.append('description', description.trim());
    if (photoFile) {
      fd.append('photo', photoFile);
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await updateAdminProject(editingId, fd);
        notify('Project updated!');
      } else {
        const res = await createAdminProject(fd);
        notify(`Project #${res.project.code} added!`);
      }
      resetForm();
      await onProjectsMutated();
      await loadOverview();
    } catch (err) {
      notify(err.message || 'Failed to save project.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(project) {
    if (!window.confirm(`Delete Project #${project.code} (${project.title})?`)) return;
    try {
      await deleteAdminProject(project.id);
      notify(`Project #${project.code} deleted.`);
      if (editingId === project.id) resetForm();
      await onProjectsMutated();
      await loadOverview();
    } catch (err) {
      notify(err.message || 'Delete failed.');
    }
  }

  async function handleToggleVoting() {
    if (!overview?.stats) return;
    try {
      const next = !overview.stats.votingOpen;
      const res = await updateAdminSettings({ votingOpen: next });
      setOverview((prev) => ({ ...prev, stats: res.stats }));
      await onProjectsMutated();
      notify(next ? 'Voting is now OPEN!' : 'Voting is now CLOSED.');
    } catch (err) {
      notify(err.message);
    }
  }

  if (!isAdmin) {
    return (
      <div className="page-content">
        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <ShieldCheck size={22} color="#facc15" />
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Admin Access Required</h2>
          </div>
          <p style={{ margin: '0 0 14px', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            Only authorized CSA organizers can register student projects (auto-numbered{' '}
            <code>001</code>, <code>002</code>, ...) with student names, descriptions, and photos.
            Telegram admins in <code>ADMIN_IDS</code> are unlocked automatically inside Telegram, or enter the admin passcode below.
          </p>

          <form onSubmit={handleUnlock} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              type="password"
              className="input"
              placeholder="Enter Admin Passcode..."
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
            />
            <button className="btn btn-gold" type="submit" disabled={verifying}>
              <Unlock size={16} /> {verifying ? 'Verifying...' : 'Unlock Admin Panel'}
            </button>
          </form>
        </section>
      </div>
    );
  }

  const displayNextCode = overview?.stats?.nextProjectCode || nextProjectCode || '001';

  return (
    <div className="page-content">
      {/* Overview Bar */}
      <section className="card hero-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={20} color="#4ade80" />
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Admin Control Center</h2>
          </div>
          <button
            className="btn btn-ghost"
            style={{ padding: '6px 10px', fontSize: '0.76rem' }}
            onClick={() => {
              saveAdminPasscode('');
              onAdminChanged(false);
            }}
          >
            <LogOut size={14} /> Lock
          </button>
        </div>

        {overview?.stats && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 }}>
              <div className="info-pill" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Projects</span>
                <strong style={{ fontSize: '1.1rem' }}>{overview.stats.projectsCount}</strong>
              </div>
              <div className="info-pill" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Total Votes</span>
                <strong style={{ fontSize: '1.1rem', color: '#facc15' }}>{overview.stats.votesCount}</strong>
              </div>
              <div className="info-pill" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Bot Q&amp;A</span>
                <strong style={{ fontSize: '1.1rem', color: '#38bdf8' }}>{overview.stats.inquiriesTotal}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Support Group:{' '}
                <strong style={{ color: overview.stats.supportGroupId ? '#4ade80' : '#fca5a5' }}>
                  {overview.stats.supportGroupId ? `Linked (${overview.stats.supportGroupId})` : 'Not linked (run /setgroup in group)'}
                </strong>
              </div>
              <button
                className={`btn ${overview.stats.votingOpen ? 'btn-danger' : 'btn-primary'}`}
                style={{ padding: '7px 12px', fontSize: '0.78rem' }}
                onClick={handleToggleVoting}
              >
                {overview.stats.votingOpen ? <Lock size={14} /> : <Unlock size={14} />}
                {overview.stats.votingOpen ? 'Close Voting' : 'Re-open Voting'}
              </button>
            </div>
          </>
        )}
      </section>

      {/* Add / Edit Project Form */}
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: '1.02rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <PlusCircle size={18} color="#facc15" />
            {editingId ? 'Edit Student Project' : 'Add Student Project'}
          </h3>
          {!editingId && <span className="code-badge">Next Code: #{displayNextCode}</span>}
        </div>

        <form onSubmit={handleSubmitProject} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
              Student Name(s) *
            </label>
            <input
              className="input"
              placeholder="e.g., Abebe Kebede, Sara Tadesse"
              value={studentNames}
              onChange={(e) => setStudentNames(e.target.value)}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
              Project Title *
            </label>
            <input
              className="input"
              placeholder="e.g., Smart Campus Assistant"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
              Category
            </label>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
              What They Built (Description) *
            </label>
            <textarea
              className="textarea"
              rows={3}
              placeholder="Describe the project, problem solved, and tech stack..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
              Project Photo {editingId ? '(optional to replace)' : '*'}
            </label>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: '14px',
                borderRadius: 12,
                border: '1px dashed rgba(56, 189, 248, 0.45)',
                background: 'rgba(14, 165, 233, 0.06)',
                cursor: 'pointer',
                fontSize: '0.86rem',
                fontWeight: 600,
                color: '#7dd3fc'
              }}
            >
              <Upload size={17} /> {photoFile ? photoFile.name : 'Choose Project Photo'}
              <input type="file" accept="image/*" hidden onChange={handleFileChange} />
            </label>
            {photoPreview && (
              <img
                src={photoPreview}
                alt="Preview"
                style={{
                  width: '100%',
                  maxHeight: 190,
                  objectFit: 'cover',
                  borderRadius: 12,
                  marginTop: 8
                }}
              />
            )}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-gold" type="submit" disabled={submitting} style={{ flex: 1 }}>
              {submitting
                ? 'Saving...'
                : editingId
                  ? 'Save Changes'
                  : `Publish as #${displayNextCode}`}
            </button>
            {editingId && (
              <button className="btn btn-ghost" type="button" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Manage Existing Projects */}
      <section className="card">
        <h3 style={{ margin: '0 0 10px', fontSize: '1rem' }}>Registered Projects ({projects.length})</h3>
        {projects.length === 0 ? (
          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            No projects added yet. Use the form above to publish #001!
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {projects.map((p) => (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: 10,
                  borderRadius: 12,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-subtle)'
                }}
              >
                <img
                  src={p.photoUrl}
                  alt={p.title}
                  style={{ width: 48, height: 48, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="code-badge" style={{ fontSize: '0.7rem', padding: '2px 7px' }}>
                      #{p.code}
                    </span>
                    <strong style={{ fontSize: '0.88rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.title}
                    </strong>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    {p.studentNames} &bull; {p.voteCount} votes
                  </div>
                </div>
                <button className="btn btn-ghost" style={{ padding: 8 }} onClick={() => startEdit(p)} title="Edit">
                  <Edit3 size={15} />
                </button>
                <button className="btn btn-danger" style={{ padding: 8 }} onClick={() => handleDelete(p)} title="Delete">
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Bot Inquiries Log */}
      {overview?.inquiries?.length > 0 && (
        <section className="card">
          <h3 style={{ margin: '0 0 10px', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageSquare size={17} color="#38bdf8" /> Recent Bot Questions &amp; Feedback
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {overview.inquiries.slice(0, 10).map((inq) => (
              <div
                key={inq.id}
                style={{
                  padding: 10,
                  borderRadius: 12,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '0.82rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <strong>
                    #{inq.id} {inq.student_name || 'Student'} ({inq.kind})
                  </strong>
                  <span style={{ color: inq.admin_reply_text ? '#4ade80' : '#facc15', fontWeight: 600 }}>
                    {inq.admin_reply_text ? 'Answered' : 'Pending'}
                  </span>
                </div>
                <div style={{ color: '#cbd5e1' }}>{inq.message_text}</div>
                {inq.admin_reply_text && (
                  <div style={{ marginTop: 6, color: '#7dd3fc', fontSize: '0.78rem' }}>
                    Reply ({inq.replied_by}): {inq.admin_reply_text}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
