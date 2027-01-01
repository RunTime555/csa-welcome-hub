import React, { useMemo, useState } from 'react';
import { Search, Heart, CheckCircle2, User, Sparkles, X, Lock, RefreshCw } from 'lucide-react';

export default function ShowcaseTab({
  projects,
  votingOpen,
  userVotedProjectId,
  onVote,
  onRefresh,
  votingId
}) {
  const [search, setSearch] = useState('');
  const [selectedProject, setSelectedProject] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => {
      return `${p.code} ${p.title} ${p.studentNames}`.toLowerCase().includes(q);
    });
  }, [projects, search]);

  const votedProject = projects.find((p) => p.id === userVotedProjectId);
  const showSearch = projects.length > 2;

  return (
    <div className="page-content">
      {/* Compact Header */}
      <section className="card" style={{ padding: 14 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 10,
            marginBottom: votedProject || showSearch ? 10 : 0
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: '0 0 3px', fontSize: '1.12rem', lineHeight: 1.2 }}>
              Student Project Showcase
            </h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>
              Tap any project to view details or vote for your favorite.
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {onRefresh && (
              <button
                className="btn btn-ghost"
                style={{ padding: '5px 8px', borderRadius: 999 }}
                onClick={onRefresh}
                title="Refresh projects"
              >
                <RefreshCw size={13} />
              </button>
            )}
            {!votingOpen ? (
              <span
                className="badge-gold"
                style={{
                  background: 'rgba(239,68,68,0.18)',
                  color: '#fca5a5',
                  borderColor: 'rgba(239,68,68,0.35)'
                }}
              >
                <Lock size={12} /> Closed
              </span>
            ) : (
              <span className="badge-gold">
                <Sparkles size={12} /> Voting Live
              </span>
            )}
          </div>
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
              marginBottom: showSearch ? 10 : 0,
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}
          >
            <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
            <span>
              You voted for <strong>#{votedProject.code}</strong> ({votedProject.title}). Each person can vote for 1 project only.
            </span>
          </div>
        )}

        {showSearch && (
          <div style={{ position: 'relative' }}>
            <Search
              size={15}
              color="#94a3b8"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 36, fontSize: '0.86rem' }}
              placeholder="Search by code (001) or name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}
      </section>

      {/* Project List */}
      {filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '32px 18px' }}>
          <div style={{ fontSize: '2rem', marginBottom: 8 }}>💻</div>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>
            {projects.length === 0 ? 'Showcase Projects Coming Soon' : 'No Matching Projects'}
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            {projects.length === 0
              ? 'Student projects will appear here as soon as the CSA team publishes the lineup!'
              : 'Try another project code (e.g. 001) or student name.'}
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
                  className={`btn ${project.userVoted ? 'btn-voted' : userVotedProjectId ? 'btn-ghost' : 'btn-gold'}`}
                  style={{ padding: '9px 16px', fontSize: '0.86rem' }}
                  disabled={!votingOpen || Boolean(userVotedProjectId) || votingId === project.id}
                  onClick={() => onVote(project.id)}
                >
                  {project.userVoted ? (
                    <>
                      <CheckCircle2 size={16} /> Voted
                    </>
                  ) : userVotedProjectId ? (
                    <>
                      <Lock size={15} /> Vote Used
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
              className={`btn ${selectedProject.userVoted ? 'btn-voted' : userVotedProjectId ? 'btn-ghost' : 'btn-gold'}`}
              style={{ width: '100%' }}
              disabled={!votingOpen || Boolean(userVotedProjectId) || votingId === selectedProject.id}
              onClick={async () => {
                await onVote(selectedProject.id);
                setSelectedProject(null);
              }}
            >
              {selectedProject.userVoted ? (
                <>
                  <CheckCircle2 size={18} /> Voted (Final)
                </>
              ) : userVotedProjectId ? (
                <>
                  <Lock size={17} /> You already used your 1 vote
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
