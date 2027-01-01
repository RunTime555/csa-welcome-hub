import React, { useState } from 'react';
import {
  Calendar,
  MapPin,
  Clock,
  Sparkles,
  ExternalLink,
  Trophy,
  Mic,
  Code2,
  MessageCircleQuestion,
  X,
  Users
} from 'lucide-react';

const ACTIVITIES = [
  { emoji: '💻', title: 'Student Project Showcases', desc: 'Explore & vote for innovative student builds' },
  { emoji: '🥽', title: 'VR Experiences', desc: 'Step into another reality at the VR zone' },
  { emoji: '🏀', title: 'Basketball & Games', desc: 'Basketball, Table Tennis & Cup Games' },
  { emoji: '📸', title: 'Photo Shoots & Tech Talks', desc: 'Capture memories, learn & connect at CSA Desk' }
];

export default function HomeTab({ projectCount, totalVotes, onNavigate }) {
  const [posterZoom, setPosterZoom] = useState(false);

  return (
    <div className="page-content">
      {/* Hero Banner */}
      <section className="card hero-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <span className="badge-gold">
            <Sparkles size={13} /> The Wait Is Finally Over
          </span>
          <span style={{ fontSize: '0.75rem', color: '#7dd3fc', fontWeight: 600 }}>
            #CSAEvents
          </span>
        </div>

        <h1 style={{ margin: '0 0 8px', fontSize: '1.45rem', lineHeight: 1.2 }}>
          CSA Welcome Event &amp; Technology Festival
        </h1>
        <p style={{ margin: '0 0 14px', color: '#cbd5e1', fontSize: '0.9rem', lineHeight: 1.55 }}>
          After being rescheduled more than twice, the moment of truth has finally arrived —{' '}
          <strong style={{ color: '#facc15' }}>where talent meets opportunity</strong>.
          Brought to you by the <strong>Computing Students Association (CSA)</strong> of Bahir Dar University,
          in partnership with <strong>Alyah</strong>, <strong>BITTEC</strong>, and co-organizer <strong>Meta Codz</strong>.
        </p>

        <div className="info-pills" style={{ marginBottom: 14 }}>
          <div className="info-pill">
            <Calendar size={18} color="#facc15" />
            <div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>Date</div>
              <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>Jan 1, 2027</div>
            </div>
          </div>
          <div className="info-pill">
            <MapPin size={18} color="#38bdf8" />
            <div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>Venue</div>
              <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>Kehas Building</div>
            </div>
          </div>
          <div className="info-pill">
            <Clock size={18} color="#a855f7" />
            <div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>Time</div>
              <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>5:00 – 10:00 LT</div>
            </div>
          </div>
        </div>

        <div className="poster-frame" onClick={() => setPosterZoom(true)}>
          <img src="/assets/event-poster.jpg" alt="CSA Welcome Event & Technology Festival Poster" />
          <span className="poster-overlay-hint">Tap to view full poster</span>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
          <button
            className="btn btn-gold"
            style={{ flex: '1 1 160px' }}
            onClick={() => onNavigate('showcase')}
          >
            <Trophy size={17} /> Vote on Projects ({projectCount})
          </button>
          <a
            className="btn btn-primary"
            style={{ flex: '1 1 150px' }}
            href="https://t.me/computingfca"
            target="_blank"
            rel="noreferrer"
          >
            <Users size={17} /> CSA Channel
          </a>
        </div>
      </section>

      {/* What's Waiting For You */}
      <section className="card">
        <h2 style={{ margin: '0 0 4px', fontSize: '1.1rem' }}>What&apos;s Waiting For You?</h2>
        <p style={{ margin: '0 0 12px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
          Come for the experience. Stay for the community. ({totalVotes} live student votes cast!)
        </p>
        <div className="activities-grid">
          {ACTIVITIES.map((act) => (
            <div key={act.title} className="activity-tile">
              <div style={{ fontSize: '1.35rem' }}>{act.emoji}</div>
              <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{act.title}</div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                {act.desc}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Meta Codz Co-Organizer & Monthly Showcase / Podcast Spotlight */}
      <section className="card metacodz-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <img
            src="/assets/metacodz-logo.jpg"
            alt="Meta Codz Logo"
            style={{
              width: 54,
              height: 54,
              borderRadius: 14,
              objectFit: 'cover',
              border: '1px solid rgba(168, 85, 247, 0.45)'
            }}
          />
          <div>
            <span
              style={{
                display: 'inline-block',
                fontSize: '0.7rem',
                fontWeight: 700,
                color: '#22d3ee',
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}
            >
              Co-Organizer Spotlight
            </span>
            <h2 style={{ margin: '2px 0 0', fontSize: '1.12rem' }}>Meta Codz &times; CSA</h2>
          </div>
        </div>

        <p style={{ margin: '0 0 12px', fontSize: '0.88rem', color: '#e2e8f0', lineHeight: 1.55 }}>
          This Welcome Event &amp; Technology Festival is proudly co-organized with{' '}
          <strong style={{ color: '#c084fc' }}>Meta Codz</strong> alongside partners{' '}
          <strong>Alyah</strong> and <strong>BITTEC</strong>.
        </p>

        <div
          style={{
            background: 'rgba(7, 13, 33, 0.55)',
            border: '1px solid rgba(34, 211, 238, 0.25)',
            borderRadius: 14,
            padding: 12,
            marginBottom: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 8
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '0.88rem', color: '#22d3ee' }}>
            <Code2 size={16} /> <Mic size={16} /> 1-Month Project Showcase &amp; Podcast
          </div>
          <p style={{ margin: 0, fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.5 }}>
            Beyond today&apos;s festival, <strong>Meta Codz</strong> hosts a{' '}
            <strong>monthly (1-month) Project Showcase</strong> and a{' '}
            <strong>Tech Podcast</strong> featuring student builders, developers, and campus innovators.
            Follow our channels so you don&apos;t miss the next showcase or episode!
          </p>
        </div>

        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#e2e8f0', marginBottom: 8 }}>
          Join Us &amp; Follow Our Channels:
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <a
            href="https://t.me/metaCodz"
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary"
            style={{ fontSize: '0.82rem', padding: '10px 12px' }}
          >
            Meta Codz Telegram <ExternalLink size={14} />
          </a>
          <a
            href="https://www.linkedin.com/company/meta-codz"
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost"
            style={{ fontSize: '0.82rem', padding: '10px 12px', borderColor: 'rgba(168,85,247,0.45)' }}
          >
            Meta Codz LinkedIn <ExternalLink size={14} />
          </a>
        </div>
        <a
          href="https://t.me/computingfca"
          target="_blank"
          rel="noreferrer"
          className="btn btn-ghost"
          style={{ width: '100%', marginTop: 8, fontSize: '0.84rem' }}
        >
          📢 Join CSA Official Telegram (t.me/computingfca) <ExternalLink size={14} />
        </a>
      </section>

      {/* Bot Q&A Info */}
      <section className="card" style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <MessageCircleQuestion size={24} color="#38bdf8" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <h3 style={{ margin: '0 0 4px', fontSize: '0.96rem' }}>Have a Question or Feedback?</h3>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Send any question or comment directly in our Telegram Bot chat (<code>/ask</code> or{' '}
            <code>/feedback</code>) — CSA organizers receive it in their admin group and reply straight back to you!
          </p>
        </div>
      </section>

      {posterZoom && (
        <div className="modal-backdrop" onClick={() => setPosterZoom(false)}>
          <div className="modal-box" style={{ padding: 10 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
              <button className="btn btn-ghost" style={{ padding: '6px 10px' }} onClick={() => setPosterZoom(false)}>
                <X size={18} /> Close
              </button>
            </div>
            <img
              src="/assets/event-poster.jpg"
              alt="Event Poster Full View"
              style={{ width: '100%', borderRadius: 12, display: 'block' }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
