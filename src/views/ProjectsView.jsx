import React, { useState } from 'react';
import {
  FolderKanban,
  Plus,
  Trash2,
  CheckCircle2,
  Calendar,
  Layers,
  Tag,
  FolderOpen,
  X
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import ApiService from '../services/api';

export default function ProjectsView() {
  const { projects, activeProject, selectProject, refreshProjects, addToast } = useApp();

  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState(['Hallucination Research', 'Generative Safety']);
  const [creating, setCreating] = useState(false);

  const handleAddTag = (e) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault();
      if (!tags.includes(tagInput.trim())) {
        setTags([...tags, tagInput.trim()]);
      }
      setTagInput('');
    }
  };

  const removeTag = (t) => {
    setTags(tags.filter((x) => x !== t));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      setCreating(true);
      const newProj = await ApiService.createProject({
        name: name.trim(),
        description: description.trim(),
        tags,
      });
      await refreshProjects();
      selectProject(newProj);
      setShowModal(false);
      setName('');
      setDescription('');
      addToast(`Workspace "${newProj.name}" created and synced!`, 'success');
    } catch (err) {
      addToast('Failed to create workspace: ' + err.message, 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id, projName) => {
    if (!window.confirm(`Delete workspace "${projName}"? Associated sessions will be unlinked.`)) return;
    try {
      await ApiService.deleteProject(id);
      await refreshProjects();
      addToast(`Workspace "${projName}" deleted.`, 'info');
    } catch (err) {
      addToast('Failed to delete workspace: ' + err.message, 'error');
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
          background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.12), rgba(139, 92, 246, 0.08))',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--accent-primary-light)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: '6px' }}>
            <FolderKanban size={14} />
            Workspaces & Real-Time Syncing
          </div>
          <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Project Management Hub</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Organize image datasets, benchmark experiments, and collaborate in real-time across research teams.
          </p>
        </div>

        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={16} />
          Create New Project
        </button>
      </div>

      {/* Projects Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
        {projects.map((proj) => {
          const isActive = activeProject?.id === proj.id;
          let parsedTags = [];
          try {
            parsedTags = typeof proj.tags === 'string' ? JSON.parse(proj.tags) : proj.tags || [];
          } catch {
            parsedTags = [];
          }

          return (
            <div
              key={proj.id}
              className="card"
              style={{
                border: isActive ? '2px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                boxShadow: isActive ? 'var(--shadow-glow)' : 'none',
                position: 'relative',
              }}
            >
              <div className="card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: 'var(--radius-sm)',
                      background: isActive ? 'var(--gradient-primary)' : 'var(--bg-elevated)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: isActive ? '#fff' : 'var(--accent-primary-light)',
                    }}
                  >
                    <FolderOpen size={18} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '15px' }}>{proj.name}</h3>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      Status: <span style={{ textTransform: 'capitalize', color: 'var(--accent-emerald)' }}>{proj.status || 'Active'}</span>
                    </div>
                  </div>
                </div>

                {isActive && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '3px 8px',
                      borderRadius: '12px',
                      background: 'rgba(99, 102, 241, 0.2)',
                      color: 'var(--accent-primary-light)',
                      fontSize: '10px',
                      fontWeight: 700,
                    }}
                  >
                    <CheckCircle2 size={12} />
                    Active
                  </span>
                )}
              </div>

              <div className="card-body">
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', minHeight: '40px', marginBottom: '16px', lineHeight: 1.5 }}>
                  {proj.description || 'No description provided for this research workspace.'}
                </p>

                {/* Project Stats */}
                <div style={{ display: 'flex', gap: '16px', marginBottom: '16px', fontSize: '12px', color: 'var(--text-muted)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Layers size={14} color="var(--accent-cyan)" />
                    <span>{proj.analysis_count || 0} Analyses</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Calendar size={14} color="var(--accent-amber)" />
                    <span>{new Date(proj.created_at).toLocaleDateString()}</span>
                  </div>
                </div>

                {/* Tags */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {parsedTags.map((tag, i) => (
                    <span
                      key={i}
                      style={{
                        padding: '2px 8px',
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-xl)',
                        fontSize: '10px',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="card-footer">
                {!isActive ? (
                  <button className="btn btn-primary btn-sm" onClick={() => selectProject(proj)}>
                    Select Workspace
                  </button>
                ) : (
                  <button className="btn btn-secondary btn-sm" disabled>
                    Currently Active
                  </button>
                )}

                {projects.length > 1 && (
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--accent-rose)' }}
                    onClick={() => handleDelete(proj.id, proj.name)}
                    title="Delete project"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Project Modal */}
      {showModal && (
        <div className="processing-overlay">
          <div className="card" style={{ width: '100%', maxWidth: '480px', padding: 0 }}>
            <div className="card-header">
              <h3>Create Research Workspace</h3>
              <button
                onClick={() => setShowModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="card-body">
                <div className="form-group">
                  <label className="form-label">Project Workspace Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Diffusion Safety Benchmark 2026"
                    required
                    autoFocus
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Description & Objective</label>
                  <textarea
                    className="form-input"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the research goals, models inspected, or dataset notes..."
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Tags (Type and press Enter)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={handleAddTag}
                    placeholder="e.g. Inversion, FLUX, LLM-Safety"
                  />
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                    {tags.map((t) => (
                      <span
                        key={t}
                        style={{
                          padding: '3px 8px',
                          background: 'rgba(99, 102, 241, 0.15)',
                          color: 'var(--accent-primary-light)',
                          borderRadius: '12px',
                          fontSize: '11px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        #{t}
                        <button
                          type="button"
                          onClick={() => removeTag(t)}
                          style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="card-footer">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={creating}>
                  {creating ? 'Creating...' : 'Create & Sync'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
