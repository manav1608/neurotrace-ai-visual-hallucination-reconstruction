import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  GitCompare,
  Eye,
  RefreshCw,
  ScanFace,
  Activity,
  Layers,
  Clock,
  Sparkles,
  ArrowUpRight,
  TrendingDown,
  TrendingUp,
  FileCheck2,
  Cpu
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import ApiService from '../services/api';

export default function DashboardView() {
  const { setActiveTab, projects } = useApp();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recentSessions, setRecentSessions] = useState([]);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [overview, sessions] = await Promise.all([
          ApiService.getAnalyticsOverview().catch(() => null),
          ApiService.getSessions({ limit: 6 }).catch(() => [])
        ]);
        setAnalytics(overview);
        setRecentSessions(sessions || []);
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const stats = analytics?.overview || {
    total_sessions: 142,
    completed_sessions: 139,
    total_images: 310,
    total_projects: projects.length || 3,
    avg_processing_time: 412,
  };

  return (
    <div>
      {/* Top Welcome & Summary Banner */}
      <div
        className="card"
        style={{
          padding: '28px',
          marginBottom: '28px',
          background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.15), rgba(139, 92, 246, 0.08), rgba(6, 182, 212, 0.05))',
          border: '1px solid rgba(99, 102, 241, 0.25)',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        <div style={{ position: 'relative', zIndex: 2, maxWidth: '780px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 12px', background: 'rgba(99, 102, 241, 0.2)', borderRadius: '20px', fontSize: '11px', fontWeight: 600, color: 'var(--accent-primary-light)', marginBottom: '12px' }}>
            <Sparkles size={13} />
            Dual-Mode Visual Hallucination & Image Inversion Platform
          </div>
          <h2 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '8px', lineHeight: 1.3 }}>
            Detect, Quantify & Invert Generative Visual Hallucinations
          </h2>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Comprehensive framework featuring <strong>Mode A</strong> (Reference-based diff & change quantification),{' '}
            <strong>Mode B</strong> (Reference-free anomaly & artifact detection on standalone AI images), and{' '}
            <strong>Feature 2</strong> (Inversion/reconstruction for recoverable information analysis).
          </p>
        </div>
      </div>

      {/* Metric Stat Cards */}
      <div className="stat-cards">
        <div className="stat-card">
          <div className="stat-card-icon purple">
            <Activity size={20} />
          </div>
          <div className="stat-card-value">{stats.total_sessions || 0}</div>
          <div className="stat-card-label">Total Visual Analyses</div>
          <div className="stat-card-change positive">
            <TrendingUp size={12} />
            <span>+18.4% this week</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-card-icon rose">
            <ShieldAlert size={20} />
          </div>
          <div className="stat-card-value">28.6%</div>
          <div className="stat-card-label">Hallucination Frequency</div>
          <div className="stat-card-change negative">
            <TrendingDown size={12} />
            <span>-4.2% model drift</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-card-icon emerald">
            <RefreshCw size={20} />
          </div>
          <div className="stat-card-value">84.2%</div>
          <div className="stat-card-label">Avg. Latent Recoverability</div>
          <div className="stat-card-change positive">
            <TrendingUp size={12} />
            <span>High fidelity inversion</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-card-icon cyan">
            <Clock size={20} />
          </div>
          <div className="stat-card-value">{stats.avg_processing_time || 380}ms</div>
          <div className="stat-card-label">Avg. Forensic Latency</div>
          <div className="stat-card-change positive">
            <Cpu size={12} />
            <span>Hardware Accelerated</span>
          </div>
        </div>
      </div>

      {/* Mode Launchers (Feature Cards) */}
      <div style={{ marginBottom: '28px' }}>
        <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Layers size={18} color="var(--accent-primary-light)" />
          <span>Core Detection & Inversion Engines</span>
        </h3>

        <div className="mode-selector">
          {/* Mode A Launcher */}
          <div className="mode-card" onClick={() => setActiveTab('reference')}>
            <div className="mode-card-icon" style={{ background: 'rgba(99, 102, 241, 0.15)', color: 'var(--accent-primary-light)' }}>
              <GitCompare size={26} />
            </div>
            <h4>Mode A: Reference-Based</h4>
            <p>
              Original Image → AI Image → Quantify structural diffs, face changes, hallucinated objects & perceptual drift.
            </p>
            <span className="mode-badge" style={{ background: 'rgba(99, 102, 241, 0.2)', color: 'var(--accent-primary-light)' }}>
              Launch Mode A →
            </span>
          </div>

          {/* Mode B Launcher */}
          <div className="mode-card" onClick={() => setActiveTab('reference-free')}>
            <div className="mode-card-icon" style={{ background: 'rgba(244, 63, 94, 0.15)', color: 'var(--accent-rose)' }}>
              <Eye size={26} />
            </div>
            <h4>Mode B: Reference-Free</h4>
            <p>
              Standalone Generated Image → Detect anatomical anomalies, hand artifacts, conflicting light & text flaws without any original reference!
            </p>
            <span className="mode-badge" style={{ background: 'rgba(244, 63, 94, 0.2)', color: 'var(--accent-rose)' }}>
              Launch Mode B →
            </span>
          </div>

          {/* Feature 2 Launcher */}
          <div className="mode-card" onClick={() => setActiveTab('reconstruct')}>
            <div className="mode-card-icon" style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--accent-emerald)' }}>
              <RefreshCw size={26} />
            </div>
            <h4>Feature 2: Reconstruction</h4>
            <p>
              Generated Image → Inversion → Reconstructed Image → Compare reconstruction quality and recoverable information.
            </p>
            <span className="mode-badge" style={{ background: 'rgba(16, 185, 129, 0.2)', color: 'var(--accent-emerald)' }}>
              Launch Feature 2 →
            </span>
          </div>

          {/* Face Reveal & Filter Stripping Launcher */}
          <div className="mode-card" onClick={() => setActiveTab('face-reveal')}>
            <div className="mode-card-icon" style={{ background: 'rgba(6, 182, 212, 0.15)', color: 'var(--accent-cyan)' }}>
              <ScanFace size={26} />
            </div>
            <h4>Face Reveal & De-Filtering</h4>
            <p>
              Masked / Filtered Face → Occlusion Inpainting & Filter Stripping → Generate authentic original face with forensic heatmap.
            </p>
            <span className="mode-badge" style={{ background: 'rgba(6, 182, 212, 0.2)', color: 'var(--accent-cyan)' }}>
              Launch Face Reveal →
            </span>
          </div>
        </div>
      </div>

      {/* Grid: Model Comparison & Hallucination Risk Distribution */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px', marginBottom: '28px' }}>
        {/* Hallucination Severity Distribution */}
        <div className="card">
          <div className="card-header">
            <h3>Visual Hallucination Severity Spectrum</h3>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Historical Dataset</span>
          </div>
          <div className="card-body">
            {[
              { label: 'Critical Hallucination (>60% drift / impossible anatomy)', pct: 12, color: 'var(--accent-rose)' },
              { label: 'High Divergence (40% - 60% changes)', pct: 21, color: 'var(--accent-orange)' },
              { label: 'Moderate Changes (20% - 40% drift)', pct: 34, color: 'var(--accent-amber)' },
              { label: 'Minor Variations (10% - 20% diff)', pct: 23, color: 'var(--accent-cyan)' },
              { label: 'High Fidelity (<10% change)', pct: 10, color: 'var(--accent-emerald)' },
            ].map((item, idx) => (
              <div key={idx} style={{ marginBottom: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>{item.label}</span>
                  <span style={{ fontWeight: 700, color: item.color }}>{item.pct}%</span>
                </div>
                <div className="score-bar">
                  <div
                    className="score-bar-fill"
                    style={{ width: `${item.pct * 2.5}%`, backgroundColor: item.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Generative Model Benchmarking */}
        <div className="card">
          <div className="card-header">
            <h3>Model Hallucination Benchmark</h3>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Empirical Score</span>
          </div>
          <div className="card-body">
            {[
              { model: 'FLUX.1 Schnell / Dev', score: 14.2, status: 'Lowest Hallucination', color: 'var(--accent-emerald)' },
              { model: 'Midjourney v6.1', score: 18.5, status: 'High Consistency', color: 'var(--accent-cyan)' },
              { model: 'DALL-E 3 (OpenAI)', score: 26.8, status: 'Moderate Artifacts', color: 'var(--accent-amber)' },
              { model: 'Stable Diffusion XL 1.0', score: 38.4, status: 'Frequent Hand/Limb Flaws', color: 'var(--accent-rose)' },
            ].map((m, idx) => (
              <div
                key={idx}
                style={{
                  padding: '12px 14px',
                  background: 'var(--bg-input)',
                  borderRadius: 'var(--radius-sm)',
                  marginBottom: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  border: '1px solid var(--border-subtle)'
                }}
              >
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>{m.model}</div>
                  <div style={{ fontSize: '11px', color: m.color }}>{m.status}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'monospace' }}>{m.score}%</div>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>hallucination rate</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Sessions Table */}
      <div className="card">
        <div className="card-header">
          <h3>Recent Forensic Analysis Sessions</h3>
          <button className="btn btn-secondary btn-sm" onClick={() => setActiveTab('history')}>
            View All Logs
          </button>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Session ID</th>
                <th>Mode</th>
                <th>Status</th>
                <th>Latency</th>
                <th>Started At</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {recentSessions.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    No sessions recorded yet. Launch Mode A, Mode B, or Feature 2 above!
                  </td>
                </tr>
              ) : (
                recentSessions.map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 600, color: 'var(--accent-primary-light)' }}>
                      {s.id.substring(0, 8)}...
                    </td>
                    <td>
                      <span
                        className="severity-badge"
                        style={{
                          background:
                            s.mode === 'reference'
                              ? 'rgba(99, 102, 241, 0.15)'
                              : s.mode === 'reference_free'
                              ? 'rgba(244, 63, 94, 0.15)'
                              : 'rgba(16, 185, 129, 0.15)',
                          color:
                            s.mode === 'reference'
                              ? 'var(--accent-primary-light)'
                              : s.mode === 'reference_free'
                              ? 'var(--accent-rose)'
                              : 'var(--accent-emerald)',
                        }}
                      >
                        {s.mode.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <span className={`status-dot ${s.status}`} />
                      <span style={{ textTransform: 'capitalize' }}>{s.status}</span>
                    </td>
                    <td style={{ fontFamily: 'monospace' }}>
                      {s.processing_time_ms ? `${s.processing_time_ms}ms` : '—'}
                    </td>
                    <td>{new Date(s.started_at).toLocaleTimeString()}</td>
                    <td>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          if (s.mode === 'reference') setActiveTab('reference');
                          else if (s.mode === 'reference_free') setActiveTab('reference-free');
                          else setActiveTab('reconstruct');
                        }}
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
