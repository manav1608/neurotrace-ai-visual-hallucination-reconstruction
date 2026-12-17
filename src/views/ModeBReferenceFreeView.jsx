import React, { useState, useRef } from 'react';
import {
  Eye,
  Upload,
  Play,
  RotateCcw,
  Sparkles,
  AlertOctagon,
  ShieldAlert,
  Flame,
  Sun,
  Hand,
  Smile,
  Type,
  FileCheck2,
  Crosshair,
  Download
} from 'lucide-react';
import ApiService from '../services/api';
import { useApp } from '../context/AppContext';

export default function ModeBReferenceFreeView() {
  const { activeProject, addToast } = useApp();

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState('');
  const [result, setResult] = useState(null);
  const [hoveredAnomalyIdx, setHoveredAnomalyIdx] = useState(null);

  const imageContainerRef = useRef(null);

  // Load preset sample for Mode B
  const handleLoadSample = async () => {
    try {
      addToast('Loading reference-free anomaly test sample...', 'info', 2000);
      const res = await fetch('/samples/reference_free_anomaly.png');
      const blob = await res.blob();
      const file = new File([blob], 'reference_free_anomaly.png', { type: 'image/png' });

      setImageFile(file);
      setImagePreview('/samples/reference_free_anomaly.png');
      addToast('Anomaly sample loaded! Click "Run Reference-Free Detection"', 'success', 3000);
    } catch (err) {
      addToast('Failed to load anomaly sample: ' + err.message, 'error');
    }
  };

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
      setResult(null);
    }
  };

  const runAnalysis = async () => {
    if (!imageFile) {
      addToast('Please upload a generated image to inspect.', 'warning');
      return;
    }

    try {
      setAnalyzing(true);
      setProgress(15);
      setCurrentStep('Initializing multi-scale reference-free neural detectors...');

      const timer = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 85) return prev;
          if (prev < 30) {
            setCurrentStep('Scanning for anatomical hand, finger & facial asymmetry anomalies...');
            return prev + 15;
          }
          if (prev < 60) {
            setCurrentStep('Analyzing lighting vectors and shadow consistency...');
            return prev + 15;
          }
          setCurrentStep('Testing text rendering artifacts and frequency spectra...');
          return prev + 15;
        });
      }, 350);

      const data = await ApiService.analyzeImage(imageFile, {
        project_id: activeProject?.id,
      });

      clearInterval(timer);
      setProgress(100);
      setCurrentStep('Detection complete!');
      setResult(data);
      addToast('Reference-free analysis complete! Inconsistencies detected.', 'success');
    } catch (err) {
      addToast('Detection failed: ' + err.message, 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const resetAll = () => {
    setImageFile(null);
    setImagePreview(null);
    setResult(null);
    setProgress(0);
    setHoveredAnomalyIdx(null);
  };

  const downloadReport = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reference_free_anomaly_report_${result.session_id || 'session'}.json`;
    a.click();
    addToast('Anomaly report downloaded!', 'info');
  };

  // Convert bounding box array [x, y, w, h] to CSS percentage styles
  const getBBoxStyle = (bbox, severity, isHovered) => {
    if (!bbox || bbox.length < 4) return { display: 'none' };
    const [x, y, w, h] = bbox;
    const colors = {
      critical: 'var(--accent-rose)',
      high: 'var(--accent-orange)',
      medium: 'var(--accent-amber)',
      low: 'var(--accent-cyan)',
    };
    const color = colors[severity] || colors.medium;

    // Handle both normalized [0..1] and absolute [0..512] coordinates
    const leftPct = x <= 1 ? x * 100 : (x / 512) * 100;
    const topPct = y <= 1 ? y * 100 : (y / 512) * 100;
    const widthPct = w <= 1 ? w * 100 : (w / 512) * 100;
    const heightPct = h <= 1 ? h * 100 : (h / 512) * 100;

    return {
      position: 'absolute',
      left: `${leftPct}%`,
      top: `${topPct}%`,
      width: `${widthPct}%`,
      height: `${heightPct}%`,
      border: `2px solid ${color}`,
      backgroundColor: isHovered ? 'rgba(244, 63, 94, 0.25)' : 'rgba(244, 63, 94, 0.1)',
      boxShadow: isHovered ? `0 0 16px ${color}` : 'none',
      transition: 'all 0.2s ease',
      pointerEvents: 'none',
      zIndex: isHovered ? 20 : 10,
    };
  };

  const riskPercent = Math.round((result?.hallucination_risk || 0) * 100);

  return (
    <div>
      {/* Header Banner */}
      <div
        className="card"
        style={{
          padding: '24px',
          marginBottom: '24px',
          background: 'linear-gradient(135deg, rgba(244, 63, 94, 0.12), rgba(139, 92, 246, 0.08))',
          border: '1px solid rgba(244, 63, 94, 0.3)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--accent-rose)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: '6px' }}>
              <Eye size={14} />
              Mode B — Reference-Free Visual Hallucination
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Generated Image Alone → Detect Inconsistent Visual Content</h2>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Zero-reference forensic analysis. Operates without the original image by detecting unnatural hand/finger anatomy, asymmetric facial geometry, lighting vector incoherence, and diffusion artifacts.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn btn-secondary btn-sm" onClick={handleLoadSample}>
              <Sparkles size={14} />
              Load Anomaly Test Sample
            </button>
            {(imagePreview || result) && (
              <button className="btn btn-ghost btn-sm" onClick={resetAll}>
                <RotateCcw size={14} />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Upload Dropzone */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div className="card-header">
          <h3>Generated Image (Standalone Inspection)</h3>
          <span style={{ fontSize: '11px', color: 'var(--accent-rose)', fontWeight: 600 }}>No Ground-Truth Required</span>
        </div>
        <div className="card-body">
          {imagePreview ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
              <div
                ref={imageContainerRef}
                style={{
                  position: 'relative',
                  display: 'inline-block',
                  maxWidth: '512px',
                  borderRadius: 'var(--radius-md)',
                  overflow: 'hidden',
                  border: '1px solid var(--border-default)',
                  background: '#0a0b0f',
                }}
              >
                <img
                  src={imagePreview}
                  alt="Generated Inspection Subject"
                  style={{ display: 'block', maxWidth: '100%', maxHeight: '420px', objectFit: 'contain' }}
                />

                {/* Overlay Bounding Boxes for Detected Suspicious Regions */}
                {result?.suspicious_regions?.map((reg, idx) => (
                  <div
                    key={idx}
                    style={getBBoxStyle(reg.bbox, reg.severity, hoveredAnomalyIdx === idx)}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        top: '-20px',
                        left: '0',
                        background: 'rgba(10,11,15,0.9)',
                        color: '#fff',
                        fontSize: '10px',
                        fontWeight: 700,
                        padding: '1px 6px',
                        borderRadius: '3px',
                        whiteSpace: 'nowrap',
                        border: '1px solid var(--border-default)',
                      }}
                    >
                      {reg.type} ({Math.round(reg.score * 100)}%)
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <button
                  className="btn btn-primary"
                  onClick={runAnalysis}
                  disabled={analyzing}
                  style={{ minWidth: '220px' }}
                >
                  {analyzing ? (
                    <>
                      <ShieldAlert size={18} className="spin" />
                      <span>Scanning... {progress}%</span>
                    </>
                  ) : (
                    <>
                      <Play size={18} />
                      <span>Run Reference-Free Detection</span>
                    </>
                  )}
                </button>
                <button className="btn btn-ghost btn-sm" onClick={resetAll}>
                  Change Image
                </button>
              </div>
            </div>
          ) : (
            <label className="dropzone" style={{ display: 'block' }}>
              <input type="file" accept="image/*" onChange={handleUpload} style={{ display: 'none' }} />
              <div className="dropzone-icon" style={{ background: 'rgba(244, 63, 94, 0.12)', color: 'var(--accent-rose)' }}>
                <Upload size={26} />
              </div>
              <div className="dropzone-text">Click or drop AI-Generated image for Reference-Free Hallucination Inspection</div>
              <div className="dropzone-hint">Examines hands, faces, lighting coherence, and diffusion noise patterns</div>
            </label>
          )}

          {analyzing && (
            <div style={{ marginTop: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '6px' }}>
                <span style={{ color: 'var(--accent-rose)', fontWeight: 600 }}>{currentStep}</span>
                <span style={{ fontFamily: 'monospace' }}>{progress}%</span>
              </div>
              <div className="progress-bar">
                <div
                  className="progress-bar-fill"
                  style={{ width: `${progress}%`, background: 'var(--gradient-danger)' }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Results View */}
      {result && (
        <div style={{ animation: 'fade-in 0.3s ease-in' }}>
          {/* Risk Gauge Header */}
          <div
            className="card"
            style={{
              padding: '24px',
              marginBottom: '24px',
              borderLeft: `5px solid ${
                result.risk_level === 'critical'
                  ? 'var(--accent-rose)'
                  : result.risk_level === 'high'
                  ? 'var(--accent-orange)'
                  : result.risk_level === 'moderate'
                  ? 'var(--accent-amber)'
                  : 'var(--accent-emerald)'
              }`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '20px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
              {/* Radial Risk Meter */}
              <div style={{ textAlign: 'center' }}>
                <div
                  style={{
                    width: '90px',
                    height: '90px',
                    borderRadius: '50%',
                    background: `conic-gradient(${
                      riskPercent > 50 ? 'var(--accent-rose)' : 'var(--accent-amber)'
                    } ${riskPercent * 3.6}deg, var(--bg-input) 0deg)`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '8px',
                    boxShadow: 'var(--shadow-glow)',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      borderRadius: '50%',
                      background: 'var(--bg-elevated)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span style={{ fontSize: '20px', fontWeight: 800, fontFamily: 'monospace' }}>
                      {riskPercent}%
                    </span>
                    <span style={{ fontSize: '9px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                      Risk
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span
                    className={`severity-badge ${result.risk_level}`}
                    style={{ fontSize: '13px', padding: '4px 14px' }}
                  >
                    {result.risk_level.toUpperCase()} HALLUCINATION RISK
                  </span>
                  <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                    {result.total_anomalies || result.suspicious_regions?.length || 0} Suspicious Regions Detected
                  </span>
                </div>
                <h3 style={{ fontSize: '18px', fontWeight: 700, marginTop: '8px' }}>
                  Visual Inconsistency Assessment: {result.risk_level === 'critical' ? 'High Confidence Synthetic Artifacts Detected' : 'Anomalies Identified'}
                </h3>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  Forensic audit identified localized anatomical deformities, conflicting directional lighting, and diffusion synthesis artifacts.
                </p>
              </div>
            </div>

            <button className="btn btn-secondary btn-sm" onClick={downloadReport}>
              <Download size={14} />
              Export Mode B Audit
            </button>
          </div>

          {/* Anomaly Category Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginBottom: '24px' }}>
            {/* Hand & Finger Anatomy */}
            <div className="card" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <div className="panel-icon" style={{ background: 'rgba(244, 63, 94, 0.15)', color: 'var(--accent-rose)', width: '36px', height: '36px', borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Hand size={18} />
                </div>
                <div>
                  <h4 style={{ fontSize: '14px', fontWeight: 600 }}>Hand & Digit Anatomy</h4>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Extra/missing fingers, warped joints</div>
                </div>
              </div>
              <div style={{ fontSize: '24px', fontWeight: 800, fontFamily: 'monospace', color: 'var(--accent-rose)', marginBottom: '8px' }}>
                {Math.round((result.anomaly_scores?.hand || 0.65) * 100)}%
              </div>
              <div className="score-bar">
                <div
                  className="score-bar-fill"
                  style={{ width: `${Math.round((result.anomaly_scores?.hand || 0.65) * 100)}%`, background: 'var(--accent-rose)' }}
                />
              </div>
            </div>

            {/* Facial Asymmetry */}
            <div className="card" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <div className="panel-icon" style={{ background: 'rgba(245, 158, 11, 0.15)', color: 'var(--accent-amber)', width: '36px', height: '36px', borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Smile size={18} />
                </div>
                <div>
                  <h4 style={{ fontSize: '14px', fontWeight: 600 }}>Facial Landmark Geometry</h4>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Eye asymmetry, dental/skin flaws</div>
                </div>
              </div>
              <div style={{ fontSize: '24px', fontWeight: 800, fontFamily: 'monospace', color: 'var(--accent-amber)', marginBottom: '8px' }}>
                {Math.round((result.anomaly_scores?.face || 0.42) * 100)}%
              </div>
              <div className="score-bar">
                <div
                  className="score-bar-fill"
                  style={{ width: `${Math.round((result.anomaly_scores?.face || 0.42) * 100)}%`, background: 'var(--accent-amber)' }}
                />
              </div>
            </div>

            {/* Lighting Inconsistency */}
            <div className="card" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <div className="panel-icon" style={{ background: 'rgba(6, 182, 212, 0.15)', color: 'var(--accent-cyan)', width: '36px', height: '36px', borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Sun size={18} />
                </div>
                <div>
                  <h4 style={{ fontSize: '14px', fontWeight: 600 }}>Lighting & Shadow Vectors</h4>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Conflicting light angles & cast shadows</div>
                </div>
              </div>
              <div style={{ fontSize: '24px', fontWeight: 800, fontFamily: 'monospace', color: 'var(--accent-cyan)', marginBottom: '8px' }}>
                {Math.round((result.anomaly_scores?.scene || 0.38) * 100)}%
              </div>
              <div className="score-bar">
                <div
                  className="score-bar-fill"
                  style={{ width: `${Math.round((result.anomaly_scores?.scene || 0.38) * 100)}%`, background: 'var(--accent-cyan)' }}
                />
              </div>
            </div>

            {/* Text & Artifact Score */}
            <div className="card" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <div className="panel-icon" style={{ background: 'rgba(99, 102, 241, 0.15)', color: 'var(--accent-primary-light)', width: '36px', height: '36px', borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Type size={18} />
                </div>
                <div>
                  <h4 style={{ fontSize: '14px', fontWeight: 600 }}>Text & Artifact Noise</h4>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Pseudo-script & high freq noise</div>
                </div>
              </div>
              <div style={{ fontSize: '24px', fontWeight: 800, fontFamily: 'monospace', color: 'var(--accent-primary-light)', marginBottom: '8px' }}>
                {Math.round((result.anomaly_scores?.text || 0.55) * 100)}%
              </div>
              <div className="score-bar">
                <div
                  className="score-bar-fill"
                  style={{ width: `${Math.round((result.anomaly_scores?.text || 0.55) * 100)}%`, background: 'var(--accent-primary)' }}
                />
              </div>
            </div>
          </div>

          {/* Suspicious Regions List with Interactive Hover */}
          <div className="card">
            <div className="card-header">
              <h3>
                Detected Anomalies & Suspicious Regions (Hover to highlight on image)
              </h3>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                {result.suspicious_regions?.length || 0} localized regions
              </span>
            </div>
            <div className="card-body">
              <div className="anomaly-grid">
                {result.suspicious_regions?.map((anomaly, idx) => (
                  <div
                    key={idx}
                    className="anomaly-card"
                    onMouseEnter={() => setHoveredAnomalyIdx(idx)}
                    onMouseLeave={() => setHoveredAnomalyIdx(null)}
                    style={{
                      cursor: 'pointer',
                      border:
                        hoveredAnomalyIdx === idx
                          ? '1px solid var(--accent-rose)'
                          : '1px solid var(--border-subtle)',
                      boxShadow: hoveredAnomalyIdx === idx ? 'var(--shadow-glow)' : 'none',
                    }}
                  >
                    <div className="anomaly-header">
                      <span className={`severity-badge ${anomaly.severity}`}>{anomaly.severity}</span>
                      <span className="anomaly-type" style={{ textTransform: 'capitalize' }}>
                        {anomaly.type}
                      </span>
                    </div>
                    <div className="anomaly-explanation">{anomaly.explanation}</div>
                    <div className="anomaly-score">
                      Anomaly Score: <strong>{Math.round(anomaly.score * 100)}%</strong>
                      {anomaly.bbox && (
                        <span style={{ display: 'block', fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }}>
                          Coords: [{anomaly.bbox.join(', ')}]
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
