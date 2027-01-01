import React, { useCallback, useEffect, useState } from 'react';
import { Home, Laptop, Trophy, ArrowLeft } from 'lucide-react';
import { fetchProjects, fetchSession, voteForProject } from './api.js';
import HomeTab from './components/HomeTab.jsx';
import ShowcaseTab from './components/ShowcaseTab.jsx';
import LeaderboardTab from './components/LeaderboardTab.jsx';
import AdminTab from './components/AdminTab.jsx';

function isAdminRoute() {
  const path = window.location.pathname.replace(/\/+$/, '');
  return path === '/admin' || window.location.search.includes('admin=1');
}

export default function App() {
  const [adminMode, setAdminMode] = useState(() => isAdminRoute());
  const [activeTab, setActiveTab] = useState('home');
  const [projects, setProjects] = useState([]);
  const [totalVotes, setTotalVotes] = useState(0);
  const [votingOpen, setVotingOpen] = useState(true);
  const [userVotedProjectId, setUserVotedProjectId] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [nextProjectCode, setNextProjectCode] = useState('001');
  const [votingId, setVotingId] = useState(null);
  const [toast, setToast] = useState('');

  const notify = useCallback((msg) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onPopState = () => setAdminMode(isAdminRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [sess, proj] = await Promise.all([fetchSession(), fetchProjects()]);
      setIsAdmin(Boolean(sess.isAdmin));
      setNextProjectCode(sess.nextProjectCode || '001');
      setProjects(proj.projects || []);
      setTotalVotes(proj.totalVotes || 0);
      setVotingOpen(Boolean(proj.votingOpen));
      setUserVotedProjectId(proj.userVotedProjectId || null);
    } catch (err) {
      notify(err.message || 'Could not load event data.');
    }
  }, [notify]);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (tg) {
      tg.ready();
      tg.expand();
      tg.setHeaderColor?.('#070d21');
      tg.setBackgroundColor?.('#070d21');
    }
    loadData();

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        loadData();
      }
    };
    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', loadData);
    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', loadData);
    };
  }, [loadData]);

  function handleTabChange(nextTab) {
    setActiveTab(nextTab);
    loadData();
  }

  async function handleVote(projectId) {
    setVotingId(projectId);
    try {
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred('light');
      const res = await voteForProject(projectId);
      setProjects(res.projects || []);
      setTotalVotes(res.totalVotes || 0);
      setUserVotedProjectId(res.userVotedProjectId || null);
      if (res.action === 'removed') {
        notify('Vote removed.');
      } else if (res.action === 'switched') {
        notify('Vote switched!');
      } else {
        notify('Vote recorded! Thank you for voting.');
      }
    } catch (err) {
      notify(err.message || 'Could not submit vote.');
    } finally {
      setVotingId(null);
    }
  }

  function exitAdminPage() {
    window.history.pushState({}, '', '/');
    setAdminMode(false);
    setActiveTab('home');
  }

  return (
    <div className="app-shell" style={adminMode ? { paddingBottom: 28 } : undefined}>
      <header className="topbar">
        <div className="brand-pill">
          <img src="/assets/csa-logo.jpg" alt="CSA" />
          <div>
            <div className="brand-title">
              {adminMode ? 'CSA Event Admin' : 'CSA Welcome Festival'}
            </div>
            <div className="brand-sub">BiT &bull; Alyah &bull; BITTEC &bull; Meta Codz</div>
          </div>
        </div>
        {adminMode ? (
          <button
            className="btn btn-ghost"
            style={{ padding: '7px 11px', fontSize: '0.78rem' }}
            onClick={exitAdminPage}
          >
            <ArrowLeft size={14} /> Public App
          </button>
        ) : (
          <img
            src="/assets/metacodz-logo.jpg"
            alt="Meta Codz"
            style={{
              width: 32,
              height: 32,
              borderRadius: 9,
              objectFit: 'cover',
              border: '1px solid rgba(168, 85, 247, 0.45)'
            }}
          />
        )}
      </header>

      {toast && <div className="toast">{toast}</div>}

      {adminMode ? (
        <AdminTab
          isAdmin={isAdmin}
          projects={projects}
          nextProjectCode={nextProjectCode}
          onAdminChanged={(val) => setIsAdmin(val)}
          onProjectsMutated={loadData}
          notify={notify}
        />
      ) : (
        <>
          {activeTab === 'home' && (
            <HomeTab
              projectCount={projects.length}
              totalVotes={totalVotes}
              onNavigate={handleTabChange}
            />
          )}

          {activeTab === 'showcase' && (
            <ShowcaseTab
              projects={projects}
              votingOpen={votingOpen}
              userVotedProjectId={userVotedProjectId}
              onVote={handleVote}
              onRefresh={loadData}
              votingId={votingId}
            />
          )}

          {activeTab === 'leaderboard' && (
            <LeaderboardTab projects={projects} totalVotes={totalVotes} />
          )}

          <nav className="bottom-nav">
            <button
              className={`nav-item ${activeTab === 'home' ? 'active' : ''}`}
              onClick={() => handleTabChange('home')}
            >
              <Home size={19} />
              <span>Home</span>
            </button>
            <button
              className={`nav-item ${activeTab === 'showcase' ? 'active' : ''}`}
              onClick={() => handleTabChange('showcase')}
            >
              <Laptop size={19} />
              <span>Projects</span>
            </button>
            <button
              className={`nav-item ${activeTab === 'leaderboard' ? 'active' : ''}`}
              onClick={() => handleTabChange('leaderboard')}
            >
              <Trophy size={19} />
              <span>Rankings</span>
            </button>
          </nav>
        </>
      )}
    </div>
  );
}
