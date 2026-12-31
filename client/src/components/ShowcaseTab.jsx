import React, { useMemo, useState } from 'react';
import { Search, Heart, CheckCircle2, User, Sparkles, X, Lock } from 'lucide-react';

const CATEGORIES = ['All', 'Software & AI', 'VR & Gaming', 'IoT & Hardware', 'Web & Mobile', 'Other'];

export default function ShowcaseTab({
  projects,
  votingOpen,
  userVotedProjectId,
  onVote,
  votingId
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedProject, setSelectedProject] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (!q) return true;
      return `${p.code} ${p.title} ${p.studentNames} ${p.description}`.toLowerCase().includes(q);
    });
  }, [projects, search, category]);

  const votedProject = projects.find((p) => p.id === userVotedProjectId);

  return (
    <div className="page-content">
      {/* Header & Search */}
      <section className="card" style={{ padding: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Student Project Showcase</h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Tap a project to inspect, or vote for your favorite!
            </div>
          </div>
          {!votingOpen ? (
            <span className="badge-gold" style={{ background: 'rgba(239,68,68,0.18)', color: '#fca5a5', borderColor: 'rgba(239,68,68,0.35)' }}>
              <Lock size={12} /> Closed
            </span>
          ) : (
            <span className="badge-gold">
              <Sparkles size={12} /> Voting Live
            </span>
          )}
        </div>

        {votedProject && (
          <div
            style={{
              background: 'rgba(34, 197, 94, 0.14)',
              border: '1px solid rgba(34, 197, 94, 0.35)',
              color: '#86efac',
              borderRadius: 12,
              padding: '8px 12px',
              fontSize: '0.8rem',
              marginBottom: 10,
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}
          >
            <CheckCircle2 size={16} />
            <span>
              You voted for <strong>#{votedProject.code}</strong> ({votedProject.title}). Tap another project to switch your vote.
            </span>
          </div>
        )}

        <div style={{ position: 'relative', marginBottom: 10 }}>
          <Search
            size={16}
            color="#94a3b8"
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            placeholder="Search by code (001), student name, or title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="chip-row">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              className={`chip ${category === cat ? 'active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Project List */}
      {filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '32px 18px' }}>
          <div style={{ fontSize: '2rem', marginBottom: 8 }}>💻</div>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>
            {projects.length === 0 ? 'No Projects Added Yet' : 'No Matching Projects'}
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            {projects.length === 0
              ? 'Event admins can add student projects with unique codes (001, 002...) in the Admin tab.'
              : 'Try clearing your search or choosing another category.'}
          </div>
        </div>
      ) : (
        filtered.map((project) => (
          <article key={project.id} className="card project-card">
            <div className="project-photo-wrap" onClick={() => setSelectedProject(project)}>
              <img src={project.photoUrl} alt={project.title} loading="lazy" />
              <div className="project-photo-badges">
                <span className="code-badge">#{project.code}</span>
                <span className="cat-pill">{project.category}</span>
              </div>
            </div>

            <div className="project-body">
              <div onClick={() => setSelectedProject(project)} style={{ cursor: 'pointer' }}>
                <h3 style={{ margin: '0 0 4px', fontSize: '1.08rem' }}>{project.title}</h3>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: '0.82rem',
                    color: '#7dd3fc',
                    fontWeight: 600,
                    marginBottom: 6
                  }}
                >
                  <User size={14} /> {project.studentNames}
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: '0.84rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.48,
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden'
                  }}
                >
                  {project.description}
                </p>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  marginTop: 6,
                  paddingTop: 10,
                  borderTop: '1px solid var(--border-subtle)'
                }}
              >
                <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>
                  <span style={{ color: '#facc15', fontSize: '1rem' }}>{project.voteCount}</span>{' '}
                  <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                    {project.voteCount === 1 ? 'vote' : 'votes'}
                  </span>
                </div>

                <button
                  className={`btn ${project.userVoted ? 'btn-voted' : 'btn-gold'}`}
                  style={{ padding: '9px 16px', fontSize: '0.86rem' }}
                  disabled={!votingOpen || votingId === project.id}
                  onClick={() => onVote(project.id)}
                >
                  {project.userVoted ? (
                    <>
                      <CheckCircle2 size={16} /> Voted
                    </>
                  ) : (
                    <>
                      <Heart size={16} /> Vote #{project.code}
                    </>
                  )}
                </button>
              </div>
            </div>
          </article>
        ))
      )}

      {/* Detail Modal */}
      {selectedProject && (
        <div className="modal-backdrop" onClick={() => setSelectedProject(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span className="code-badge">Project #{selectedProject.code}</span>
              <button
                className="btn btn-ghost"
                style={{ padding: '6px 10px' }}
                onClick={() => setSelectedProject(null)}
              >
                <X size={18} />
              </button>
            </div>

            <img
              src={selectedProject.photoUrl}
              alt={selectedProject.title}
              style={{
                width: '100%',
                maxHeight: 280,
                objectFit: 'cover',
                borderRadius: 14,
                marginBottom: 12
              }}
            />

            <span className="cat-pill" style={{ display: 'inline-block', marginBottom: 8 }}>
              {selectedProject.category}
            </span>
            <h2 style={{ margin: '0 0 6px', fontSize: '1.25rem' }}>{selectedProject.title}</h2>
            <div style={{ color: '#7dd3fc', fontWeight: 600, fontSize: '0.88rem', marginBottom: 10 }}>
              Built by: {selectedProject.studentNames}
            </div>
            <p style={{ margin: '0 0 16px', color: '#cbd5e1', fontSize: '0.9rem', lineHeight: 1.6 }}>
              {selectedProject.description}
            </p>

            <button
              className={`btn ${selectedProject.userVoted ? 'btn-voted' : 'btn-gold'}`}
              style={{ width: '100%' }}
              disabled={!votingOpen || votingId === selectedProject.id}
              onClick={async () => {
                await onVote(selectedProject.id);
                setSelectedProject(null);
              }}
            >
              {selectedProject.userVoted ? (
                <>
                  <CheckCircle2 size={18} /> Voted (Tap to remove vote)
                </>
              ) : (
                <>
                  <Heart size={18} /> Vote for Project #{selectedProject.code}
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
