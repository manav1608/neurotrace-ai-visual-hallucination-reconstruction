import React, { useState } from 'react';
import {
  Bell,
  RefreshCw,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Info,
  CheckCheck
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function Header() {
  const {
    activeTab,
    activeProject,
    unreadCount,
    notifications,
    markAllNotificationsRead,
    setActiveTab,
    liveAnalysisProgress
  } = useApp();

  const [showNotifications, setShowNotifications] = useState(false);

  const tabTitles = {
    dashboard: 'Visual Intelligence & Hallucination Overview',
    reference: 'Mode A: Reference-Based Hallucination Quantification',
    'reference-free': 'Mode B: Reference-Free Visual Hallucination Detection',
    reconstruct: 'Feature 2: Latent Inversion & Image Reconstruction Analysis',
    projects: 'Project Management & Collaboration Workspaces',
    history: 'Session History & Forensic Audit Trail',
  };

  return (
    <header className="main-header">
      <div className="header-left">
        <div>
          <h2>{tabTitles[activeTab] || 'NeuroTrace AI'}</h2>
          <div className="header-breadcrumb">
            <span>Project</span>
            <span className="separator">/</span>
            <span style={{ color: 'var(--accent-primary-light)', fontWeight: 600 }}>
              {activeProject?.name || 'Default Workspace'}
            </span>
            <span className="separator">/</span>
            <span>{activeTab.toUpperCase()}</span>
          </div>
        </div>
      </div>

      <div className="header-right">
        {/* Real-time sync indicator badge */}
        <div className="online-indicator">
          <span className="online-dot" />
          <span>Real-time Sync Active</span>
        </div>

        {/* Live Analysis Progress Chip */}
        {liveAnalysisProgress && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              background: 'rgba(99, 102, 241, 0.15)',
              border: '1px solid var(--accent-primary)',
              borderRadius: 'var(--radius-xl)',
              fontSize: '12px',
              color: 'var(--accent-primary-light)',
            }}
          >
            <RefreshCw size={14} className="spin" />
            <span>Analyzing: {liveAnalysisProgress.step} ({liveAnalysisProgress.progress}%)</span>
          </div>
        )}

        {/* Quick Launch Buttons */}
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => setActiveTab('reference')}
          title="Mode A: Compare original vs generated"
        >
          <Sparkles size={14} />
          <span>Mode A</span>
        </button>

        <button
          className="btn btn-secondary btn-sm"
          onClick={() => setActiveTab('reference-free')}
          title="Mode B: Reference-free anomaly detection"
        >
          <span>Mode B</span>
        </button>

        {/* Notification Bell */}
        <div style={{ position: 'relative' }}>
          <button
            className="header-btn"
            onClick={() => setShowNotifications(!showNotifications)}
            aria-label="Notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && <span className="badge">{unreadCount}</span>}
          </button>

          {showNotifications && (
            <div
              style={{
                position: 'absolute',
                top: '48px',
                right: '0',
                width: '360px',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-default)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-lg)',
                zIndex: 1000,
                overflow: 'hidden',
                animation: 'fade-in 0.2s ease-out',
              }}
            >
              <div
                style={{
                  padding: '12px 16px',
                  borderBottom: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ fontSize: '13px', fontWeight: 600 }}>Real-time Notifications</div>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllNotificationsRead}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--accent-primary-light)',
                      fontSize: '11px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <CheckCheck size={13} />
                    Mark all read
                  </button>
                )}
              </div>

              <div style={{ maxHeight: '340px', overflowY: 'auto' }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                    No notifications yet. Real-time updates appear here.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      style={{
                        padding: '12px 16px',
                        borderBottom: '1px solid var(--border-subtle)',
                        background: n.read ? 'transparent' : 'rgba(99, 102, 241, 0.05)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '10px',
                      }}
                    >
                      {n.type === 'success' ? (
                        <CheckCircle2 size={16} color="var(--accent-emerald)" style={{ flexShrink: 0, marginTop: '2px' }} />
                      ) : n.type === 'warning' ? (
                        <AlertTriangle size={16} color="var(--accent-amber)" style={{ flexShrink: 0, marginTop: '2px' }} />
                      ) : (
                        <Info size={16} color="var(--accent-cyan)" style={{ flexShrink: 0, marginTop: '2px' }} />
                      )}
                      <div>
                        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>{n.title}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>{n.message}</div>
                        <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px' }}>
                          {new Date(n.created_at).toLocaleTimeString()}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
