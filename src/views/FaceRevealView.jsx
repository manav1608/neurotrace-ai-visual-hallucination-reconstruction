import React, { useState } from 'react';
import {
  ScanFace,
  Upload,
  Play,
  RotateCcw,
  Sparkles,
  Eye,
  EyeOff,
  Activity,
  CheckCircle2,
  Download,
  Layers,
  Fingerprint,
  Palette,
} from 'lucide-react';
import ImageSlider from '../components/ImageSlider';
import ApiService from '../services/api';
import { useApp } from '../context/AppContext';

export default function FaceRevealView() {
  const { activeProject, addToast } = useApp();

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [revealMode, setRevealMode] = useState('auto');

  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState('');
  const [result, setResult] = useState(null);

  // Load sample for Mask Removal (Image 1)
  const handleLoadSampleMask = async () => {
    try {
      addToast('Loading Masked Face sample (Image 1)...', 'info', 2000);
      const res = await fetch('/samples/masked_cctv_sample.jpg');
      const blob = await res.blob();
      const file = new File([blob], 'masked_cctv_sample.jpg', { type: 'image/jpeg' });

      setImageFile(file);
      setImagePreview('/samples/masked_cctv_sample.jpg');
      setResult(null);
      addToast('Masked sample loaded! Click "Run Face Reveal & De-Filtering"', 'success', 3000);
    } catch (err) {
      addToast('Failed to load sample: ' + err.message, 'error');
    }
  };

  // Load sample for Filter Removal (Image 2)
  const handleLoadSampleFilter = async () => {
    try {
      addToast('Loading Filtered Face sample (Image 2)...', 'info', 2000);
      const res = await fetch('/samples/filtered_warp_sample.jpg');
      const blob = await res.blob();
      const file = new File([blob], 'filtered_warp_sample.jpg', { type: 'image/jpeg' });

      setImageFile(file);
      setImagePreview('/samples/filtered_warp_sample.jpg');
      setResult(null);
      addToast('Warp filter sample loaded! Click "Run Face Reveal & De-Filtering"', 'success', 3000);
    } catch (err) {
      addToast('Failed to load sample: ' + err.message, 'error');
    }
  };

  // Load sample for Shocked / Gaping Mouth Warp (Image 3)
  const handleLoadSampleShocked = async () => {
    try {
      addToast('Loading Shocked / Big Eyes & Gaping Mouth sample (Image 3)...', 'info', 2000);
      const res = await fetch('/samples/shocked_warp_sample.webp');
      const blob = await res.blob();
      const file = new File([blob], 'shocked_warp_sample.webp', { type: 'image/webp' });

      setImageFile(file);
      setImagePreview('/samples/shocked_warp_sample.webp');
      setResult(null);
      addToast('Shocked filter sample loaded! Click "Run Face Reveal & De-Filtering"', 'success', 3000);
    } catch (err) {
      addToast('Failed to load sample: ' + err.message, 'error');
    }
  };

  // Load sample for Snapchat Big Mouth & Bug Eyes (Image 4)
  const handleLoadSampleSnap = async () => {
    try {
      addToast('Loading Snapchat Big Mouth & Bug Eyes sample (Image 4)...', 'info', 2000);
      const res = await fetch('/samples/snap_warp_sample.webp');
      const blob = await res.blob();
      const file = new File([blob], 'snap_warp_sample.webp', { type: 'image/webp' });

      setImageFile(file);
      setImagePreview('/samples/snap_warp_sample.webp');
      setResult(null);
      addToast('Snapchat filter sample loaded! Click "Run Face Reveal & De-Filtering"', 'success', 3000);
    } catch (err) {
      addToast('Failed to load sample: ' + err.message, 'error');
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

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
      setResult(null);
    }
  };

  const runFaceReveal = async () => {
    if (!imageFile) {
      addToast('Please upload an image with a face to analyse.', 'warning');
      return;
    }

    try {
      setAnalyzing(true);
      setProgress(10);
      setCurrentStep('Detecting facial landmarks & bounding boxes...');

      const timer = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 85) return prev;
          if (prev < 25) {
            setCurrentStep('Scanning for occlusions (masks, sunglasses, scarves)...');
            return prev + 12;
          }
          if (prev < 45) {
            setCurrentStep('Detecting applied filters (beauty, tint, vignette, saturation)...');
            return prev + 12;
          }
          if (prev < 65) {
            setCurrentStep('Running GAN-based inpainting on occluded regions...');
            return prev + 12;
          }
          setCurrentStep('Computing face reveal quality metrics...');
          return prev + 12;
        });
      }, 450);

      const data = await ApiService.faceReveal(imageFile, {
        project_id: activeProject?.id,
        mode: revealMode,
      });

      clearInterval(timer);
      setProgress(100);
      setCurrentStep('Face reveal complete!');
      setResult(data);
      addToast(
        `Face Reveal complete — ${data.reveal_metrics?.occlusion_count || 0} occlusion(s) & ${data.reveal_metrics?.filter_count || 0} filter(s) detected!`,
        'success'
      );
    } catch (err) {
      addToast('Face reveal failed: ' + err.message, 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const resetAll = () => {
    setImageFile(null);
    setImagePreview(null);
    setResult(null);
    setProgress(0);
  };

  const downloadReport = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `face_reveal_audit_${result.session_id || 'session'}.json`;
    a.click();
    addToast('Face reveal report downloaded!', 'info');
  };

  const metrics = result?.reveal_metrics || {};
  const occlusions = result?.occlusions || [];
  const filters = result?.filters || [];

  const severityColor = (severity) => {
    switch (severity) {
      case 'critical': return '#f43f5e';
      case 'high':     return '#f97316';
      case 'medium':   return '#f59e0b';
      default:         return '#10b981';
    }
  };

  const typeIcon = (type) => {
    switch (type) {
      case 'sunglasses':     return '🕶️';
      case 'face_mask':      return '😷';
      case 'hand_cover':     return '✋';
      case 'scarf_bandana':  return '🧣';
      case 'sticker_overlay':return '🎭';
      case 'headwear':       return '🧢';
      default:               return '❓';
    }
  };

  const filterIcon = (type) => {
    switch (type) {
      case 'beauty_smooth':     return '✨';
      case 'color_tint':        return '🎨';
      case 'saturation_boost':  return '🌈';
      case 'vignette':          return '🔲';
      case 'gamma_contrast':    return '🌗';
      default:                  return '🔍';
    }
  };

  return (
    <div>
      {/* Header Banner */}
      <div
        className="card"
        style={{
          padding: '24px',
          marginBottom: '24px',
          background: 'linear-gradient(135deg, rgba(244, 63, 94, 0.12), rgba(249, 115, 22, 0.08))',
          border: '1px solid rgba(244, 63, 94, 0.3)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--accent-rose)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: '6px' }}>
              <ScanFace size={14} />
              Feature 3 — Face Reveal & De-Occlusion Engine
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Occluded Face → Detect Masks / Filters → Generate Revealed Original Face</h2>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Detects and removes face occlusions (masks, sunglasses, scarves, hand-coverings, stickers) and applied visual filters
              (beauty, colour tint, saturation, vignette, gamma), then reconstructs the original unobstructed face using GAN-based inpainting.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button className="btn btn-secondary btn-sm" onClick={handleLoadSampleMask}>
              <Sparkles size={14} />
              Sample 1: Masked CCTV
            </button>
            <button className="btn btn-secondary btn-sm" onClick={handleLoadSampleFilter}>
              <Sparkles size={14} />
              Sample 2: Warp Filter
            </button>
            <button className="btn btn-secondary btn-sm" onClick={handleLoadSampleShocked}>
              <Sparkles size={14} />
              Sample 3: Shocked O-Mouth
            </button>
            <button className="btn btn-secondary btn-sm" onClick={handleLoadSampleSnap}>
              <Sparkles size={14} />
              Sample 4: Snapchat Big Mouth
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

      {/* Upload and Config */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '20px', marginBottom: '24px' }}>
        {/* Upload Dropzone */}
        <div className="card">
          <div className="card-header">
            <h3>Upload Face Image</h3>
            <span style={{ fontSize: '11px', color: 'var(--accent-rose)', fontWeight: 600 }}>Source Face</span>
          </div>
          <div className="card-body">
            {imagePreview ? (
              <div className="dropzone-preview" style={{ width: '100%', textAlign: 'center' }}>
                <img
                  src={imagePreview}
                  alt="Face Reveal Target"
                  style={{ maxHeight: '280px', width: 'auto', borderRadius: 'var(--radius-md)' }}
                />
                <button
                  className="remove-btn"
                  onClick={() => {
                    setImageFile(null);
                    setImagePreview(null);
                  }}
                  title="Remove"
                >
                  ×
                </button>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '8px' }}>
                  {imageFile?.name} ({imageFile ? Math.round(imageFile.size / 1024) : 0} KB)
                </div>
              </div>
            ) : (
              <label
                className="dropzone"
                style={{ display: 'block' }}
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
              >
                <input type="file" accept="image/*" onChange={handleUpload} style={{ display: 'none' }} />
                <div className="dropzone-icon" style={{ background: 'rgba(244, 63, 94, 0.12)', color: 'var(--accent-rose)' }}>
                  <Upload size={24} />
                </div>
                <div className="dropzone-text">Click or drop an image with a face</div>
                <div className="dropzone-hint">Supports faces with masks, sunglasses, filters, stickers, or any occlusion</div>
              </label>
            )}
          </div>
        </div>

        {/* Configuration */}
        <div className="card">
          <div className="card-header">
            <h3>Reveal Engine Configuration</h3>
          </div>
          <div className="card-body">
            <div className="form-group">
              <label className="form-label">Detection & Reveal Mode</label>
              <select
                className="form-input"
                value={revealMode}
                onChange={(e) => setRevealMode(e.target.value)}
                disabled={analyzing}
              >
                <option value="auto">Auto (Detect All Occlusions & Filters)</option>
                <option value="occlusion_only">Occlusion Removal Only</option>
                <option value="filter_only">Filter Stripping Only</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Inpainting Engine</label>
              <select className="form-input" disabled={analyzing}>
                <option value="gan_inpaint">GAN-Based Face Inpainting (DeepFillV2)</option>
                <option value="diffusion_restore">Diffusion Face Restoration (CodeFormer)</option>
                <option value="exemplar_guided">Exemplar-Guided Completion (GFPGAN)</option>
              </select>
            </div>

            <div style={{ marginTop: '12px', padding: '10px 12px', borderRadius: 'var(--radius-sm)', background: 'rgba(244, 63, 94, 0.06)', border: '1px solid rgba(244, 63, 94, 0.15)', fontSize: '12px', color: 'var(--text-secondary)' }}>
              <div style={{ fontWeight: 600, color: 'var(--accent-rose)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Eye size={12} /> What this detects:
              </div>
              <div>Masks • Sunglasses • Scarves • Hand-coverings • Stickers • Beauty filters • Colour tints • Saturation shifts • Vignette • Gamma adjustments</div>
            </div>

            <button
              className="btn btn-primary"
              onClick={runFaceReveal}
              disabled={!imageFile || analyzing}
              style={{ width: '100%', marginTop: '16px', background: analyzing ? undefined : 'linear-gradient(135deg, #f43f5e, #f97316)' }}
            >
              {analyzing ? (
                <>
                  <ScanFace size={16} className="spin" />
                  <span>Revealing... {progress}%</span>
                </>
              ) : (
                <>
                  <Play size={16} />
                  <span>Run Face Reveal Analysis</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      {analyzing && (
        <div className="card" style={{ padding: '20px', marginBottom: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '8px' }}>
            <span style={{ color: 'var(--accent-rose)', fontWeight: 600 }}>{currentStep}</span>
            <span style={{ fontFamily: 'monospace' }}>{progress}%</span>
          </div>
          <div className="progress-bar">
            <div
              className="progress-bar-fill"
              style={{ width: `${progress}%`, background: 'linear-gradient(135deg, #f43f5e, #f97316)' }}
            />
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* RESULTS */}
      {/* ══════════════════════════════════════════════════════════════ */}
      {result && (
        <div style={{ animation: 'fade-in 0.3s ease-in' }}>

          {/* Summary Banner */}
          <div
            className="card"
            style={{
              padding: '24px',
              marginBottom: '24px',
              borderLeft: `5px solid ${metrics.occlusion_count > 0 || metrics.filter_count > 0 ? 'var(--accent-rose)' : 'var(--accent-emerald)'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '20px',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span
                  className={`severity-badge ${metrics.reveal_quality === 'excellent' ? 'low' : metrics.reveal_quality === 'good' ? 'low' : 'medium'}`}
                  style={{ fontSize: '12px', padding: '4px 12px' }}
                >
                  {metrics.reveal_quality || 'Analyzed'} Reveal
                </span>
                <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                  Latency: {result.processing_time_ms}ms
                </span>
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: 700, marginTop: '8px' }}>
                {metrics.occlusion_count || 0} Occlusion{metrics.occlusion_count !== 1 ? 's' : ''} Detected
                {' '}&bull;{' '}
                {metrics.filter_count || 0} Filter{metrics.filter_count !== 1 ? 's' : ''} Detected
                {' '}&bull;{' '}
                Reveal Score: {Math.round((metrics.face_reveal_score || 0) * 100)}%
              </h3>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                {metrics.occlusion_count > 0 || metrics.filter_count > 0
                  ? `Face occlusions covering ${Math.round((metrics.occlusion_coverage || 0) * 100)}% of the face area were detected and inpainted. ${metrics.filter_count} image filter(s) were neutralised.`
                  : 'No significant occlusions or filters were detected on this face image.'}
              </p>
            </div>

            <button className="btn btn-secondary btn-sm" onClick={downloadReport}>
              <Download size={14} />
              Export Reveal Audit
            </button>
          </div>

          {/* Interactive Before/After Slider */}
          <div className="card" style={{ padding: '24px', marginBottom: '24px' }}>
            <div className="card-header" style={{ padding: '0 0 16px 0', border: 'none' }}>
              <div>
                <h3>Before & After — Face Reveal Comparison</h3>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  Slide to compare the original occluded face against the revealed/restored face.
                </span>
              </div>
            </div>

            <ImageSlider
              originalUrl={ApiService.imageUrl(result.source_image?.url) || imagePreview}
              generatedUrl={ApiService.imageUrl(result.revealed_image?.url)}
              originalLabel="Occluded / Filtered Face"
              generatedLabel="Revealed Original Face"
            />
          </div>

          {/* Occlusion Heatmap */}
          {result.heatmap_url && (
            <div className="card" style={{ padding: '24px', marginBottom: '24px' }}>
              <div className="card-header" style={{ padding: '0 0 16px 0', border: 'none' }}>
                <h3>Occlusion Heatmap</h3>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Red regions indicate detected occlusions</span>
              </div>
              <div style={{ textAlign: 'center' }}>
                <img
                  src={result.heatmap_url}
                  alt="Occlusion Heatmap"
                  style={{ maxWidth: '100%', maxHeight: '400px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}
                />
              </div>
            </div>
          )}

          {/* Detection Cards Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '24px' }}>

            {/* Occlusions Detected */}
            <div className="card">
              <div className="card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(244, 63, 94, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-rose)' }}>
                    <EyeOff size={16} />
                  </div>
                  <h3>Occlusions Detected ({occlusions.length})</h3>
                </div>
              </div>
              <div className="card-body" style={{ maxHeight: '380px', overflowY: 'auto' }}>
                {occlusions.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--text-muted)' }}>
                    <CheckCircle2 size={32} style={{ marginBottom: '8px', color: 'var(--accent-emerald)' }} />
                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--accent-emerald)' }}>No Occlusions Detected</div>
                    <div style={{ fontSize: '12px', marginTop: '4px' }}>The face appears to be fully visible</div>
                  </div>
                ) : (
                  occlusions.map((occ, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '14px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-tertiary)',
                        marginBottom: '10px',
                        borderLeft: `4px solid ${severityColor(occ.severity)}`,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '18px' }}>{typeIcon(occ.type)}</span>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '13px' }}>{occ.label}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'capitalize' }}>Region: {occ.region?.replace('_', ' ')}</div>
                          </div>
                        </div>
                        <span
                          className={`severity-badge ${occ.severity}`}
                          style={{ fontSize: '10px', padding: '2px 8px' }}
                        >
                          {occ.severity}
                        </span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', fontSize: '12px' }}>
                        <div className="result-row" style={{ padding: '4px 0' }}>
                          <span className="result-row-label">Confidence</span>
                          <span className="result-row-value" style={{ color: 'var(--accent-rose)' }}>
                            {Math.round(occ.confidence * 100)}%
                          </span>
                        </div>
                        <div className="result-row" style={{ padding: '4px 0' }}>
                          <span className="result-row-label">Colour Deviation</span>
                          <span className="result-row-value">{occ.color_deviation}%</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Filters Detected */}
            <div className="card">
              <div className="card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(249, 115, 22, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-orange)' }}>
                    <Palette size={16} />
                  </div>
                  <h3>Filters Detected ({filters.length})</h3>
                </div>
              </div>
              <div className="card-body" style={{ maxHeight: '380px', overflowY: 'auto' }}>
                {filters.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--text-muted)' }}>
                    <CheckCircle2 size={32} style={{ marginBottom: '8px', color: 'var(--accent-emerald)' }} />
                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--accent-emerald)' }}>No Filters Detected</div>
                    <div style={{ fontSize: '12px', marginTop: '4px' }}>The image appears to have natural, unfiltered colours</div>
                  </div>
                ) : (
                  filters.map((flt, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '14px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-tertiary)',
                        marginBottom: '10px',
                        borderLeft: `4px solid ${severityColor(flt.severity)}`,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '18px' }}>{filterIcon(flt.type)}</span>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '13px' }}>{flt.label}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Type: {flt.type?.replace(/_/g, ' ')}</div>
                          </div>
                        </div>
                        <span
                          className={`severity-badge ${flt.severity}`}
                          style={{ fontSize: '10px', padding: '2px 8px' }}
                        >
                          {flt.severity}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                        <span className="result-row-label">Confidence</span>
                        <span className="result-row-value" style={{ color: 'var(--accent-orange)' }}>
                          {Math.round(flt.confidence * 100)}%
                        </span>
                      </div>
                      {flt.details && (
                        <div style={{ marginTop: '6px', fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'monospace', background: 'var(--bg-card)', padding: '6px 8px', borderRadius: '4px' }}>
                          {Object.entries(flt.details).map(([k, v]) => (
                            <span key={k} style={{ marginRight: '12px' }}>{k}: <span style={{ color: 'var(--text-primary)' }}>{typeof v === 'number' ? v.toFixed(3) : v}</span></span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Metrics Panels Grid */}
          <div className="result-grid">
            {/* Reveal Quality Metrics */}
            <div className="result-panel">
              <div className="result-panel-header">
                <div className="panel-icon" style={{ background: 'rgba(244, 63, 94, 0.15)', color: 'var(--accent-rose)' }}>
                  <Fingerprint size={16} />
                </div>
                <h4>Reveal Quality Metrics</h4>
              </div>
              <div className="result-panel-body">
                <div className="result-row">
                  <span className="result-row-label">Face Reveal Score</span>
                  <span className="result-row-value positive">
                    {Math.round((metrics.face_reveal_score || 0) * 100)}%
                  </span>
                </div>
                <div className="result-row">
                  <span className="result-row-label">Reveal Quality Grade</span>
                  <span className="result-row-value" style={{ textTransform: 'capitalize', color: metrics.reveal_quality === 'excellent' || metrics.reveal_quality === 'good' ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                    {metrics.reveal_quality || 'N/A'}
                  </span>
                </div>
                <div className="result-row">
                  <span className="result-row-label">SSIM (Structure Preservation)</span>
                  <span className="result-row-value">
                    {metrics.ssim !== undefined ? metrics.ssim.toFixed(4) : '—'}
                  </span>
                </div>
                <div className="result-row">
                  <span className="result-row-label">PSNR Fidelity</span>
                  <span className="result-row-value">
                    {metrics.psnr !== undefined ? `${metrics.psnr} dB` : '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Detection Summary */}
            <div className="result-panel">
              <div className="result-panel-header">
                <div className="panel-icon" style={{ background: 'rgba(249, 115, 22, 0.15)', color: 'var(--accent-orange)' }}>
                  <Layers size={16} />
                </div>
                <h4>Detection Summary</h4>
              </div>
              <div className="result-panel-body">
                <div className="result-row">
                  <span className="result-row-label">Total Detections</span>
                  <span className="result-row-value info">{metrics.total_detections || 0}</span>
                </div>
                <div className="result-row">
                  <span className="result-row-label">Physical Occlusions</span>
                  <span className="result-row-value negative">{metrics.occlusion_count || 0}</span>
                </div>
                <div className="result-row">
                  <span className="result-row-label">Digital Filters</span>
                  <span className="result-row-value warning">{metrics.filter_count || 0}</span>
                </div>
                <div className="result-row">
                  <span className="result-row-label">Face Area Occluded</span>
                  <span className="result-row-value">
                    {Math.round((metrics.occlusion_coverage || 0) * 100)}%
                  </span>
                </div>
              </div>
            </div>

            {/* Confidence Breakdown */}
            <div className="result-panel">
              <div className="result-panel-header">
                <div className="panel-icon" style={{ background: 'rgba(99, 102, 241, 0.15)', color: 'var(--accent-primary-light)' }}>
                  <Activity size={16} />
                </div>
                <h4>Confidence & Processing</h4>
              </div>
              <div className="result-panel-body">
                <div className="result-row">
                  <span className="result-row-label">Avg Occlusion Confidence</span>
                  <span className="result-row-value">
                    {metrics.avg_occlusion_confidence ? `${Math.round(metrics.avg_occlusion_confidence * 100)}%` : '—'}
                  </span>
                </div>
                <div className="result-row">
                  <span className="result-row-label">Avg Filter Confidence</span>
                  <span className="result-row-value">
                    {metrics.avg_filter_confidence ? `${Math.round(metrics.avg_filter_confidence * 100)}%` : '—'}
                  </span>
                </div>
                <div className="result-row">
                  <span className="result-row-label">Processing Time</span>
                  <span className="result-row-value">{result.processing_time_ms} ms</span>
                </div>
                <div className="result-row">
                  <span className="result-row-label">Reveal Mode</span>
                  <span className="result-row-value info" style={{ textTransform: 'capitalize' }}>
                    {result.reveal_mode || 'auto'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
