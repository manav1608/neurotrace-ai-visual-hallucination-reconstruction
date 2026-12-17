import React from 'react';
import {
  LayoutDashboard,
  GitCompare,
  Eye,
  RefreshCw,
  ScanFace,
  FolderKanban,
  History,
  ShieldAlert,
  Users,
  ChevronDown
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function Sidebar() {
  const {
    activeTab,
    setActiveTab,
    projects,
    activeProject,
    selectProject,
    activeUsersCount,
    user
  } = useApp();

  const navItems = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'reference', label: 'Mode A: Reference-Based', icon: GitCompare, badge: 'Quantify' },
    { id: 'reference-free', label: 'Mode B: Reference-Free', icon: Eye, badge: 'No-Ref' },
    { id: 'reconstruct', label: 'Feature 2: Reconstruction', icon: RefreshCw, badge: 'Invert' },
    { id: 'face-reveal', label: 'Feature 3: Face Reveal', icon: ScanFace, badge: 'Reveal' },
  ];

  const managementItems = [
    { id: 'projects', label: 'Projects & Workspaces', icon: FolderKanban, count: projects.length },
    { id: 'history', label: 'Analysis Audit Logs', icon: History },
  ];

  return (
    <aside className="sidebar">
      {/* Brand Header */}
      <div className="sidebar-logo">
        <div className="logo-icon">
          <ShieldAlert size={22} color="#ffffff" />
        </div>
        <div>
          <h1>NeuroTrace AI</h1>
          <div className="subtitle">Visual Hallucination Lab</div>
        </div>
      </div>

      {/* Project Switcher */}
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)' }}>
        <div style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.8px', color: 'var(--text-muted)', marginBottom: '6px', fontWeight: 600 }}>
          Active Project
        </div>
        <div style={{ position: 'relative' }}>
          <select
            value={activeProject?.id || ''}
            onChange={(e) => {
              const p = projects.find((x) => x.id === e.target.value);
              if (p) selectProject(p);
            }}
            className="form-input"
            style={{
              padding: '6px 28px 6px 10px',
              fontSize: '12px',
              fontWeight: 500,
              backgroundColor: 'var(--bg-card)',
              cursor: 'pointer'
            }}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            {projects.length === 0 && <option value="">Default Project</option>}
          </select>
        </div>
      </div>

      {/* Navigation Sections */}
      <nav className="sidebar-nav">
        <div className="nav-section">
          <div className="nav-section-title">Detection & Analysis</div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`nav-item ${isActive ? 'active' : ''}`}
                style={{ width: '100%', textAlign: 'left', border: 'none', background: 'none' }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.badge && (
                  <span
                    className="nav-badge"
                    style={{
                      background: isActive ? 'var(--accent-primary)' : 'rgba(99, 102, 241, 0.15)',
                      color: isActive ? '#fff' : 'var(--accent-primary-light)',
                      fontSize: '9px',
                      padding: '2px 6px'
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="nav-section">
          <div className="nav-section-title">Management & Sync</div>
          {managementItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`nav-item ${isActive ? 'active' : ''}`}
                style={{ width: '100%', textAlign: 'left', border: 'none', background: 'none' }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span className="nav-badge" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }}>
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Sidebar Footer with Active Researcher and User */}
      <div className="sidebar-footer">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <div className="online-indicator" style={{ padding: '4px 8px', fontSize: '11px' }}>
            <span className="online-dot" />
            <span>{activeUsersCount} Researcher{activeUsersCount !== 1 ? 's' : ''} Online</span>
          </div>
          <span style={{ fontSize: '10px', color: 'var(--accent-emerald)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
            ● WS Sync
          </span>
        </div>

        <div className="sidebar-user">
          <div className="sidebar-user-avatar">
            {user?.username ? user.username.charAt(0).toUpperCase() : 'R'}
          </div>
          <div className="sidebar-user-info">
            <div className="name">{user?.username || 'Researcher'}</div>
            <div className="role">{user?.role || 'Lead Safety Specialist'}</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
