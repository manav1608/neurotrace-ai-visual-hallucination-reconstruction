import React, { useState, useRef } from 'react';
import { Columns, SplitSquareVertical, Flame, Layers } from 'lucide-react';

export default function ImageSlider({
  originalUrl,
  generatedUrl,
  heatmapUrl,
  originalLabel = 'Original Image',
  generatedLabel = 'AI Generated Image',
  heatmapLabel = 'Difference Heatmap'
}) {
  const [sliderPos, setSliderPos] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [viewMode, setViewMode] = useState('slider'); // 'slider' | 'side-by-side' | 'heatmap' | 'overlay'
  const [heatmapOpacity, setHeatmapOpacity] = useState(0.7);
  const containerRef = useRef(null);

  const handleMove = (clientX) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
    const percent = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPos(percent);
  };

  const handleTouchMove = (e) => {
    if (e.touches && e.touches[0]) {
      handleMove(e.touches[0].clientX);
    }
  };

  const handleMouseMove = (e) => {
    if (isDragging) {
      handleMove(e.clientX);
    }
  };

  return (
    <div style={{ width: '100%' }}>
      {/* View Mode Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '12px',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <div className="tabs" style={{ margin: 0 }}>
          <button
            className={`tab ${viewMode === 'slider' ? 'active' : ''}`}
            onClick={() => setViewMode('slider')}
          >
            <SplitSquareVertical size={14} style={{ display: 'inline', marginRight: '6px' }} />
            Interactive Split
          </button>
          <button
            className={`tab ${viewMode === 'side-by-side' ? 'active' : ''}`}
            onClick={() => setViewMode('side-by-side')}
          >
            <Columns size={14} style={{ display: 'inline', marginRight: '6px' }} />
            Side-by-Side
          </button>
          {heatmapUrl && (
            <button
              className={`tab ${viewMode === 'heatmap' ? 'active' : ''}`}
              onClick={() => setViewMode('heatmap')}
            >
              <Flame size={14} style={{ display: 'inline', marginRight: '6px' }} />
              Heatmap Alone
            </button>
          )}
          {heatmapUrl && (
            <button
              className={`tab ${viewMode === 'overlay' ? 'active' : ''}`}
              onClick={() => setViewMode('overlay')}
            >
              <Layers size={14} style={{ display: 'inline', marginRight: '6px' }} />
              Heatmap Overlay
            </button>
          )}
        </div>

        {viewMode === 'overlay' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-secondary)' }}>
            <span>Heatmap Opacity:</span>
            <input
              type="range"
              min="0.1"
              max="1"
              step="0.05"
              value={heatmapOpacity}
              onChange={(e) => setHeatmapOpacity(parseFloat(e.target.value))}
              style={{ width: '100px', cursor: 'pointer' }}
            />
            <span style={{ fontFamily: 'monospace' }}>{Math.round(heatmapOpacity * 100)}%</span>
          </div>
        )}
      </div>

      {/* Mode 1: Interactive Split Slider */}
      {viewMode === 'slider' && (
        <div
          ref={containerRef}
          onMouseDown={() => setIsDragging(true)}
          onMouseUp={() => setIsDragging(false)}
          onMouseLeave={() => setIsDragging(false)}
          onMouseMove={handleMouseMove}
          onTouchMove={handleTouchMove}
          style={{
            position: 'relative',
            width: '100%',
            height: '460px',
            borderRadius: 'var(--radius-lg)',
            overflow: 'hidden',
            cursor: 'ew-resize',
            userSelect: 'none',
            border: '1px solid var(--border-default)',
            background: '#0a0b0f',
          }}
        >
          {/* Base: AI-generated Image */}
          <img
            src={generatedUrl}
            alt={generatedLabel}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              objectFit: 'contain',
            }}
          />
          <div
            className="comparison-image"
            style={{
              position: 'absolute',
              top: 14,
              right: 14,
              background: 'rgba(10,11,15,0.85)',
              padding: '4px 12px',
              borderRadius: 'var(--radius-xl)',
              fontSize: '11px',
              fontWeight: 600,
              color: 'var(--accent-primary-light)',
              border: '1px solid var(--border-default)',
              zIndex: 5,
            }}
          >
            {generatedLabel}
          </div>

          {/* Top Layer: Original Reference clipped to slider position */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: `${sliderPos}%`,
              height: '100%',
              overflow: 'hidden',
              borderRight: '2px solid var(--accent-primary)',
              boxShadow: '4px 0 16px rgba(0,0,0,0.5)',
            }}
          >
            <img
              src={originalUrl}
              alt={originalLabel}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: containerRef.current ? `${containerRef.current.clientWidth}px` : '100%',
                height: '100%',
                objectFit: 'contain',
                maxWidth: 'none',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 14,
                left: 14,
                background: 'rgba(10,11,15,0.85)',
                padding: '4px 12px',
                borderRadius: 'var(--radius-xl)',
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--accent-cyan)',
                border: '1px solid var(--border-default)',
                zIndex: 5,
              }}
            >
              {originalLabel}
            </div>
          </div>

          {/* Draggable Divider Handle */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `${sliderPos}%`,
              width: '2px',
              background: '#fff',
              zIndex: 10,
              pointerEvents: 'none',
              transform: 'translateX(-50%)',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: 'var(--gradient-primary)',
                boxShadow: '0 0 16px rgba(99, 102, 241, 0.8)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontSize: '11px',
                fontWeight: 'bold',
              }}
            >
              ⇄
            </div>
          </div>
        </div>
      )}

      {/* Mode 2: Side-by-Side Dual/Triple view */}
      {viewMode === 'side-by-side' && (
        <div className={`image-comparison ${heatmapUrl ? 'triple' : ''}`}>
          <div className="comparison-image">
            <img src={originalUrl} alt={originalLabel} />
            <div className="image-label" style={{ color: 'var(--accent-cyan)' }}>
              {originalLabel}
            </div>
          </div>

          <div className="comparison-image">
            <img src={generatedUrl} alt={generatedLabel} />
            <div className="image-label" style={{ color: 'var(--accent-primary-light)' }}>
              {generatedLabel}
            </div>
          </div>

          {heatmapUrl && (
            <div className="comparison-image">
              <img src={heatmapUrl} alt={heatmapLabel} />
              <div className="image-label" style={{ color: 'var(--accent-rose)' }}>
                {heatmapLabel}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mode 3: Difference Heatmap */}
      {viewMode === 'heatmap' && heatmapUrl && (
        <div
          className="comparison-image"
          style={{ width: '100%', height: '460px', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <img src={heatmapUrl} alt={heatmapLabel} style={{ maxHeight: '100%', objectFit: 'contain' }} />
          <div className="image-label" style={{ color: 'var(--accent-rose)' }}>
            Pixel-Level Difference Heatmap (Hallucination Divergence)
          </div>
        </div>
      )}

      {/* Mode 4: Heatmap Overlay */}
      {viewMode === 'overlay' && heatmapUrl && (
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '460px',
            borderRadius: 'var(--radius-lg)',
            overflow: 'hidden',
            border: '1px solid var(--border-default)',
            background: '#0a0b0f',
          }}
        >
          <img
            src={generatedUrl}
            alt={generatedLabel}
            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
          />
          <img
            src={heatmapUrl}
            alt={heatmapLabel}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              opacity: heatmapOpacity,
              mixBlendMode: 'screen',
              pointerEvents: 'none',
            }}
          />
          <div
            className="comparison-image"
            style={{
              position: 'absolute',
              top: 14,
              left: 14,
              background: 'rgba(10,11,15,0.85)',
              padding: '4px 12px',
              borderRadius: 'var(--radius-xl)',
              fontSize: '11px',
              fontWeight: 600,
              color: 'var(--accent-amber)',
              border: '1px solid var(--border-default)',
            }}
          >
            Heatmap Overlay ({Math.round(heatmapOpacity * 100)}% Opacity)
          </div>
        </div>
      )}
    </div>
  );
}
