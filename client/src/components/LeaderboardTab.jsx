import React, { useMemo } from 'react';
import { Trophy, Medal } from 'lucide-react';

export default function LeaderboardTab({ projects, totalVotes }) {
  const ranked = useMemo(() => {
    return [...projects].sort((a, b) => {
      if (b.voteCount !== a.voteCount) return b.voteCount - a.voteCount;
      return Number(a.code) - Number(b.code);
    });
  }, [projects]);

  const topVotes = ranked[0]?.voteCount || 0;

  return (
    <div className="page-content">
      <section className="card hero-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <Trophy size={22} color="#facc15" />
          <h2 style={{ margin: 0, fontSize: '1.18rem' }}>Live Showcase Leaderboard</h2>
        </div>
        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
          Real-time student rankings across {projects.length} project(s) and {totalVotes} total vote(s).
        </p>
      </section>

      {ranked.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 28, color: 'var(--text-secondary)' }}>
          No projects registered yet.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {ranked.map((project, idx) => {
            const pct = topVotes > 0 ? Math.round((project.voteCount / topVotes) * 100) : 0;
            const share = totalVotes > 0 ? Math.round((project.voteCount / totalVotes) * 100) : 0;
            const medalColors = ['#facc15', '#cbd5e1', '#fb923c'];

            return (
              <div key={project.id} className="card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 10,
                      background: idx < 3 ? 'rgba(250, 204, 21, 0.14)' : 'rgba(255,255,255,0.05)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      color: idx < 3 ? medalColors[idx] : 'var(--text-secondary)',
                      flexShrink: 0
                    }}
                  >
                    {idx < 3 ? <Medal size={18} color={medalColors[idx]} /> : `#${idx + 1}`}
                  </div>

                  <img
                    src={project.photoUrl}
                    alt={project.title}
                    style={{ width: 46, height: 46, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }}
                  />

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                      <span className="code-badge" style={{ fontSize: '0.72rem', padding: '2px 7px' }}>
                        #{project.code}
                      </span>
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: '0.92rem',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}
                      >
                        {project.title}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                      {project.studentNames}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontWeight: 800, color: '#facc15', fontSize: '1rem' }}>
                      {project.voteCount}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{share}%</div>
                  </div>
                </div>

                <div
                  style={{
                    marginTop: 10,
                    height: 6,
                    borderRadius: 999,
                    background: 'rgba(255,255,255,0.06)',
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      borderRadius: 999,
                      background:
                        idx === 0
                          ? 'linear-gradient(90deg, #facc15, #f59e0b)'
                          : 'linear-gradient(90deg, #0ea5e9, #a855f7)'
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
