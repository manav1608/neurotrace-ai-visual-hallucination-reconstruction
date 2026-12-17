import React, { useState, useEffect } from 'react';
import {
  History,
  GitCompare,
  Eye,
  RefreshCw,
  ScanFace,
  Search,
  Download,
  X
} from 'lucide-react';
import ApiService from '../services/api';
import { useApp } from '../context/AppContext';

export default function SessionsHistoryView() {
  const { addToast } = useApp();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modeFilter, setModeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedSession, setSelectedSession] = useState(null);
  const [sessionDetails, setSessionDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const params = {};
      if (modeFilter !== 'all') params.mode = modeFilter;
      const data = await ApiService.getSessions(params);
      setSessions(data);
    } catch (err) {
      addToast('Failed to load session logs: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, [modeFilter]);

  const inspectSession = async (session) => {
    try {
      setSelectedSession(session);
      setLoadingDetails(true);
      const details = await ApiService.getSession(session.id);
      setSessionDetails(details);
    } catch (err) {
      addToast('Failed to load session details: ' + err.message, 'error');
    } finally {
      setLoadingDetails(false);
    }
  };

  const filteredSessions = sessions.filter((s) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return s.id.toLowerCase().includes(q) || s.mode.toLowerCase().includes(q);
  });

  return (
    <div>
      {/* Header Banner */}
      <div
        className="card"
        style={{
          padding: '24px',
          marginBottom: '24px',
          background: 'linear-gradient(135deg, rgba(6, 182, 212, 0.12), rgba(99, 102, 241, 0.08))',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--accent-cyan)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: '6px' }}>
            <History size={14} />
            Forensic Audit Trail & Session Archive
          </div>
          <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Analysis Session History</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Permanent record of all reference-based comparisons, zero-reference anomaly detections, and latent reconstructions.
          </p>
        </div>

        <button className="btn btn-secondary btn-sm" onClick={fetchSessions}>
          <RefreshCw size={14} />
          Refresh Audit Trail
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="card" style={{ padding: '16px 20px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          {/* Filter Tabs */}
          <div className="tabs" style={{ margin: 0 }}>
            <button
              className={`tab ${modeFilter === 'all' ? 'active' : ''}`}
              onClick={() => setModeFilter('all')}
            >
              All Modes
            </button>
            <button
              className={`tab ${modeFilter === 'reference' ? 'active' : ''}`}
              onClick={() => setModeFilter('reference')}
            >
              <GitCompare size={13} style={{ display: 'inline', marginRight: '4px' }} />
              Mode A (Reference)
            </button>
            <button
              className={`tab ${modeFilter === 'reference_free' ? 'active' : ''}`}
              onClick={() => setModeFilter('reference_free')}
            >
              <Eye size={13} style={{ display: 'inline', marginRight: '4px' }} />
              Mode B (Reference-Free)
            </button>
            <button
              className={`tab ${modeFilter === 'reconstruction' ? 'active' : ''}`}
              onClick={() => setModeFilter('reconstruction')}
            >
              <RefreshCw size={13} style={{ display: 'inline', marginRight: '4px' }} />
              Feature 2 (Reconstruct)
            </button>
            <button
              className={`tab ${modeFilter === 'face_reveal' ? 'active' : ''}`}
              onClick={() => setModeFilter('face_reveal')}
            >
              <ScanFace size={13} style={{ display: 'inline', marginRight: '4px' }} />
              Face Reveal
            </button>
          </div>

          {/* Search box */}
          <div style={{ position: 'relative', width: '280px' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              className="form-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Session ID..."
              style={{ paddingLeft: '36px' }}
            />
          </div>
        </div>
      </div>

      {/* Sessions Table */}
      <div className="card">
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Session ID</th>
                <th>Mode</th>
                <th>Status</th>
                <th>Latency</th>
                <th>Timestamp</th>
                <th>Thumbnails</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    Loading session audit logs...
                  </td>
                </tr>
              ) : filteredSessions.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    No sessions match the selected filter.
                  </td>
                </tr>
              ) : (
                filteredSessions.map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 600, color: 'var(--accent-primary-light)' }}>
                      {s.id.substring(0, 12)}...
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
                              : s.mode === 'face_reveal'
                              ? 'rgba(6, 182, 212, 0.15)'
                              : 'rgba(16, 185, 129, 0.15)',
                          color:
                            s.mode === 'reference'
                              ? 'var(--accent-primary-light)'
                              : s.mode === 'reference_free'
                              ? 'var(--accent-rose)'
                              : s.mode === 'face_reveal'
                              ? 'var(--accent-cyan)'
                              : 'var(--accent-emerald)',
                        }}
                      >
                        {s.mode.replace('_', ' ').toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <span className={`status-dot ${s.status}`} />
                      <span style={{ textTransform: 'capitalize' }}>{s.status}</span>
                    </td>
                    <td style={{ fontFamily: 'monospace' }}>
                      {s.processing_time_ms ? `${s.processing_time_ms} ms` : '—'}
                    </td>
                    <td>
                      <div style={{ fontSize: '12px' }}>{new Date(s.started_at).toLocaleDateString()}</div>
                      <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                        {new Date(s.started_at).toLocaleTimeString()}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        {s.original_url && (
                          <img
                            src={ApiService.imageUrl(s.original_url)}
                            alt="Original"
                            style={{ width: '28px', height: '28px', borderRadius: '4px', objectFit: 'cover' }}
                            title="Original Reference"
                          />
                        )}
                        {s.generated_url && (
                          <img
                            src={ApiService.imageUrl(s.generated_url)}
                            alt="Generated"
                            style={{ width: '28px', height: '28px', borderRadius: '4px', objectFit: 'cover' }}
                            title="Generated AI Image"
                          />
                        )}
                        {s.reconstructed_url && (
                          <img
                            src={ApiService.imageUrl(s.reconstructed_url)}
                            alt="Reconstructed"
                            style={{ width: '28px', height: '28px', borderRadius: '4px', objectFit: 'cover' }}
                            title="Reconstructed Image"
                          />
                        )}
                      </div>
                    </td>
                    <td>
                      <button className="btn btn-secondary btn-sm" onClick={() => inspectSession(s)}>
                        Inspect Forensic Log
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Session Inspector Modal */}
      {selectedSession && (
        <div className="processing-overlay">
          <div className="card" style={{ width: '100%', maxWidth: '720px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="card-header">
              <div>
                <h3 style={{ fontSize: '16px' }}>Forensic Session Inspector</h3>
                <span style={{ fontSize: '11px', fontFamily: 'monospace', color: 'var(--accent-primary-light)' }}>
                  ID: {selectedSession.id}
                </span>
              </div>
              <button
                onClick={() => {
                  setSelectedSession(null);
                  setSessionDetails(null);
                }}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <div className="card-body">
              {loadingDetails ? (
                <div style={{ padding: '40px', textAlign: 'center' }}>
                  <div className="loading-spinner" style={{ margin: '0 auto 16px' }} />
                  <p style={{ color: 'var(--text-muted)' }}>Loading forensic records...</p>
                </div>
              ) : sessionDetails ? (
                <div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
                    <div style={{ padding: '12px', background: 'var(--bg-input)', borderRadius: 'var(--radius-sm)' }}>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Analysis Mode</div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--accent-primary-light)', textTransform: 'uppercase', marginTop: '2px' }}>
                        {sessionDetails.mode}
                      </div>
                    </div>
                    <div style={{ padding: '12px', background: 'var(--bg-input)', borderRadius: 'var(--radius-sm)' }}>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Processing Latency</div>
                      <div style={{ fontSize: '14px', fontWeight: 700, fontFamily: 'monospace', marginTop: '2px' }}>
                        {sessionDetails.processing_time_ms} ms
                      </div>
                    </div>
                  </div>

                  {/* Mode Specific Inspection */}
                  {sessionDetails.details?.comparison && (
                    <div style={{ marginBottom: '20px' }}>
                      <h4 style={{ fontSize: '13px', fontWeight: 600, marginBottom: '10px' }}>
                        Mode A: Comparison Metrics
                      </h4>
                      <div className="result-panel">
                        <div className="result-panel-body" style={{ padding: '12px 16px' }}>
                          <div className="result-row">
                            <span className="result-row-label">SSIM (Structural Similarity)</span>
                            <span className="result-row-value info">{sessionDetails.details.comparison.ssim?.toFixed(4)}</span>
                          </div>
                          <div className="result-row">
                            <span className="result-row-label">Overall Visual Change</span>
                            <span className="result-row-value negative">
                              {Math.round((sessionDetails.details.comparison.overall_visual_change || 0) * 100)}%
                            </span>
                          </div>
                          <div className="result-row">
                            <span className="result-row-label">Consistency Score</span>
                            <span className="result-row-value positive">
                              {Math.round((sessionDetails.details.comparison.overall_visual_consistency || 0) * 100)}%
                            </span>
                          </div>
                          <div className="result-row">
                            <span className="result-row-label">Hallucinated Objects</span>
                            <span className="result-row-value warning">+{sessionDetails.details.comparison.object_added || 0}</span>
                          </div>
                        </div>
                      </div>

                      {sessionDetails.details.comparison.heatmap_url && (
                        <div style={{ marginTop: '16px', textAlign: 'center' }}>
                          <div style={{ fontSize: '12px', fontWeight: 600, marginBottom: '8px' }}>Saved Difference Heatmap</div>
                          <img
                            src={ApiService.imageUrl(sessionDetails.details.comparison.heatmap_url)}
                            alt="Heatmap"
                            style={{ maxHeight: '200px', borderRadius: 'var(--radius-md)' }}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {sessionDetails.details?.score && (
                    <div style={{ marginBottom: '20px' }}>
                      <h4 style={{ fontSize: '13px', fontWeight: 600, marginBottom: '10px' }}>
                        Mode B: Anomaly Scores
                      </h4>
                      <div className="result-panel">
                        <div className="result-panel-body" style={{ padding: '12px 16px' }}>
                          <div className="result-row">
                            <span className="result-row-label">Hallucination Risk</span>
                            <span className="result-row-value negative">
                              {Math.round((sessionDetails.details.score.hallucination_risk || 0) * 100)}%
                            </span>
                          </div>
                          <div className="result-row">
                            <span className="result-row-label">Risk Level</span>
                            <span className="result-row-value" style={{ textTransform: 'uppercase' }}>
                              {sessionDetails.details.score.risk_level}
                            </span>
                          </div>
                          <div className="result-row">
                            <span className="result-row-label">Hand/Finger Anomaly Score</span>
                            <span className="result-row-value warning">
                              {Math.round((sessionDetails.details.score.hand_anomaly_score || 0) * 100)}%
                            </span>
                          </div>
                          <div className="result-row">
                            <span className="result-row-label">Face Landmark Anomaly</span>
                            <span className="result-row-value">
                              {Math.round((sessionDetails.details.score.face_anomaly_score || 0) * 100)}%
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {sessionDetails.details?.reconstruction && (
                    <div style={{ marginBottom: '20px' }}>
                      <h4 style={{ fontSize: '13px', fontWeight: 600, marginBottom: '10px' }}>
                        Feature 2: Reconstruction Metrics
                      </h4>
                      <div className="result-panel">
                        <div className="result-panel-body" style={{ padding: '12px 16px' }}>
                          <div className="result-row">
                            <span className="result-row-label">Reconstruction SSIM</span>
                            <span className="result-row-value positive">{sessionDetails.details.reconstruction.ssim?.toFixed(4)}</span>
                          </div>
                          <div className="result-row">
                            <span className="result-row-label">PSNR</span>
                            <span className="result-row-value">{sessionDetails.details.reconstruction.psnr} dB</span>
                          </div>
                          <div className="result-row">
                            <span className="result-row-label">Semantic Recoverability</span>
                            <span className="result-row-value info">
                              {Math.round((sessionDetails.details.reconstruction.semantic_similarity || 0) * 100)}%
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {sessionDetails.details?.face_reveal && (
                    <div style={{ marginBottom: '20px' }}>
                      <h4 style={{ fontSize: '13px', fontWeight: 600, marginBottom: '10px', color: 'var(--accent-cyan)' }}>
                        Face Reveal & Occlusion Stripping Metrics
                      </h4>
                      <div className="result-panel">
                        <div className="result-panel-body" style={{ padding: '12px 16px' }}>
                          <div className="result-row">
                            <span className="result-row-label">Face Reveal Fidelity Score</span>
                            <span className="result-row-value positive">
                              {Math.round((sessionDetails.details.face_reveal.face_reveal_score || 0) * 100)}%
                            </span>
                          </div>
                          <div className="result-row">
                            <span className="result-row-label">Reveal Quality</span>
                            <span className="result-row-value" style={{ textTransform: 'capitalize' }}>
                              {sessionDetails.details.face_reveal.reveal_quality}
                            </span>
                          </div>
                          <div className="result-row">
                            <span className="result-row-label">Detected Occlusions</span>
                            <span className="result-row-value warning">
                              {sessionDetails.details.face_reveal.occlusion_count} detected ({Math.round((sessionDetails.details.face_reveal.occlusion_coverage || 0) * 100)}% coverage)
                            </span>
                          </div>
                          <div className="result-row">
                            <span className="result-row-label">Detected Filters</span>
                            <span className="result-row-value info">
                              {sessionDetails.details.face_reveal.filter_count} detected
                            </span>
                          </div>
                          <div className="result-row">
                            <span className="result-row-label">PSNR / SSIM</span>
                            <span className="result-row-value">
                              {sessionDetails.details.face_reveal.psnr ? `${sessionDetails.details.face_reveal.psnr} dB` : '—'} / {sessionDetails.details.face_reveal.ssim?.toFixed(3) || '—'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div>No details available.</div>
              )}
            </div>

            <div className="card-footer">
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(sessionDetails || selectedSession, null, 2)], {
                    type: 'application/json',
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `session_${selectedSession.id}.json`;
                  a.click();
                }}
              >
                <Download size={14} />
                Export Audit JSON
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
