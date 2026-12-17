const Database = require('better-sqlite3');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DB_PATH = path.join(__dirname, 'hallucination.db');

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initializeDatabase();
  }
  return db;
}

function initializeDatabase() {
  db.exec(`
    -- Users table for authentication and analytics
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      avatar_url TEXT,
      role TEXT DEFAULT 'researcher',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_active DATETIME DEFAULT CURRENT_TIMESTAMP,
      total_analyses INTEGER DEFAULT 0,
      total_projects INTEGER DEFAULT 0
    );

    -- Projects for organizing analyses
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      user_id TEXT NOT NULL,
      status TEXT DEFAULT 'active',
      tags TEXT DEFAULT '[]',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    -- Visual images storage
    CREATE TABLE IF NOT EXISTS visual_images (
      id TEXT PRIMARY KEY,
      project_id TEXT,
      user_id TEXT NOT NULL,
      image_type TEXT NOT NULL CHECK(image_type IN ('original','generated','reconstructed','revealed')),
      file_path TEXT NOT NULL,
      filename TEXT NOT NULL,
      hash TEXT,
      width INTEGER,
      height INTEGER,
      format TEXT,
      file_size INTEGER,
      model TEXT,
      prompt TEXT,
      seed TEXT,
      generation_params TEXT,
      quality_score REAL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES projects(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    -- Analysis sessions
    CREATE TABLE IF NOT EXISTS analysis_sessions (
      id TEXT PRIMARY KEY,
      project_id TEXT,
      user_id TEXT NOT NULL,
      mode TEXT NOT NULL CHECK(mode IN ('reference','reference_free','reconstruction','face_reveal')),
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending','processing','completed','failed')),
      original_image_id TEXT,
      generated_image_id TEXT,
      reconstructed_image_id TEXT,
      started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME,
      processing_time_ms INTEGER,
      FOREIGN KEY (project_id) REFERENCES projects(id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (original_image_id) REFERENCES visual_images(id),
      FOREIGN KEY (generated_image_id) REFERENCES visual_images(id),
      FOREIGN KEY (reconstructed_image_id) REFERENCES visual_images(id)
    );

    -- Face detections
    CREATE TABLE IF NOT EXISTS visual_faces (
      id TEXT PRIMARY KEY,
      image_id TEXT NOT NULL,
      session_id TEXT,
      face_index INTEGER DEFAULT 0,
      bbox_x REAL, bbox_y REAL, bbox_w REAL, bbox_h REAL,
      confidence REAL,
      landmarks TEXT,
      embedding TEXT,
      attributes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (image_id) REFERENCES visual_images(id),
      FOREIGN KEY (session_id) REFERENCES analysis_sessions(id)
    );

    -- Object detections
    CREATE TABLE IF NOT EXISTS visual_objects (
      id TEXT PRIMARY KEY,
      image_id TEXT NOT NULL,
      session_id TEXT,
      class_name TEXT NOT NULL,
      bbox_x REAL, bbox_y REAL, bbox_w REAL, bbox_h REAL,
      confidence REAL,
      embedding TEXT,
      attributes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (image_id) REFERENCES visual_images(id),
      FOREIGN KEY (session_id) REFERENCES analysis_sessions(id)
    );

    -- Reference-based comparisons
    CREATE TABLE IF NOT EXISTS visual_comparisons (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      face_identity_similarity REAL,
      face_landmark_change REAL,
      face_attribute_changes INTEGER DEFAULT 0,
      face_consistency_score REAL,
      object_added INTEGER DEFAULT 0,
      object_removed INTEGER DEFAULT 0,
      object_moved INTEGER DEFAULT 0,
      object_changed INTEGER DEFAULT 0,
      object_consistency_score REAL,
      scene_similarity REAL,
      scene_layout_change REAL,
      scene_consistency_score REAL,
      pixel_difference REAL,
      ssim REAL,
      lpips REAL,
      perceptual_similarity REAL,
      semantic_similarity REAL,
      overall_visual_change REAL,
      overall_visual_consistency REAL,
      change_details TEXT,
      heatmap_path TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (session_id) REFERENCES analysis_sessions(id)
    );

    -- Reference-free anomalies
    CREATE TABLE IF NOT EXISTS visual_anomalies (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      image_id TEXT NOT NULL,
      anomaly_type TEXT NOT NULL,
      bbox_x REAL, bbox_y REAL, bbox_w REAL, bbox_h REAL,
      score REAL,
      severity TEXT CHECK(severity IN ('low','medium','high','critical')),
      explanation TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (session_id) REFERENCES analysis_sessions(id),
      FOREIGN KEY (image_id) REFERENCES visual_images(id)
    );

    -- Reference-free scores
    CREATE TABLE IF NOT EXISTS reference_free_scores (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      hallucination_risk REAL,
      risk_level TEXT,
      face_anomaly_score REAL,
      hand_anomaly_score REAL,
      object_anomaly_score REAL,
      scene_anomaly_score REAL,
      text_anomaly_score REAL,
      vlm_consistency_score REAL,
      suspicious_regions TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (session_id) REFERENCES analysis_sessions(id)
    );

    -- Reconstruction results
    CREATE TABLE IF NOT EXISTS reconstruction_results (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      generated_image_id TEXT NOT NULL,
      reconstructed_image_id TEXT,
      reconstruction_mode TEXT CHECK(reconstruction_mode IN ('generation_aware','blind')),
      ssim REAL,
      lpips REAL,
      mse REAL,
      psnr REAL,
      semantic_similarity REAL,
      face_similarity REAL,
      object_preservation REAL,
      reconstruction_error REAL,
      reconstruction_quality TEXT,
      latent_path TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (session_id) REFERENCES analysis_sessions(id),
      FOREIGN KEY (generated_image_id) REFERENCES visual_images(id),
      FOREIGN KEY (reconstructed_image_id) REFERENCES visual_images(id)
    );

    -- Face reveal results
    CREATE TABLE IF NOT EXISTS face_reveal_results (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      source_image_id TEXT NOT NULL,
      revealed_image_id TEXT,
      reveal_mode TEXT DEFAULT 'auto',
      face_bbox TEXT,
      face_confidence REAL,
      occlusions TEXT,
      filters TEXT,
      occlusion_count INTEGER DEFAULT 0,
      filter_count INTEGER DEFAULT 0,
      occlusion_coverage REAL,
      face_reveal_score REAL,
      reveal_quality TEXT,
      ssim REAL,
      psnr REAL,
      mse REAL,
      heatmap_path TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (session_id) REFERENCES analysis_sessions(id),
      FOREIGN KEY (source_image_id) REFERENCES visual_images(id),
      FOREIGN KEY (revealed_image_id) REFERENCES visual_images(id)
    );

    -- User analytics / activity log
    CREATE TABLE IF NOT EXISTS user_analytics (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT,
      entity_id TEXT,
      metadata TEXT,
      ip_address TEXT,
      user_agent TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    -- Real-time sync events
    CREATE TABLE IF NOT EXISTS sync_events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      payload TEXT,
      synced INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    -- Notifications
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT,
      read INTEGER DEFAULT 0,
      link TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    -- Performance Indexes
    CREATE INDEX IF NOT EXISTS idx_sessions_project ON analysis_sessions(project_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON analysis_sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_mode ON analysis_sessions(mode);
    CREATE INDEX IF NOT EXISTS idx_comparisons_session ON visual_comparisons(session_id);
    CREATE INDEX IF NOT EXISTS idx_anomalies_session ON visual_anomalies(session_id);
    CREATE INDEX IF NOT EXISTS idx_scores_session ON reference_free_scores(session_id);
    CREATE INDEX IF NOT EXISTS idx_reconstruction_session ON reconstruction_results(session_id);
    CREATE INDEX IF NOT EXISTS idx_face_reveal_session ON face_reveal_results(session_id);
  `);

  // Automatic schema migrations for existing databases
  try {
    const viInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='visual_images'").get();
    if (viInfo && viInfo.sql && !viInfo.sql.includes("'revealed'")) {
      db.pragma('foreign_keys = OFF');
      db.exec(`
        CREATE TABLE visual_images_temp (
          id TEXT PRIMARY KEY,
          project_id TEXT,
          user_id TEXT NOT NULL,
          image_type TEXT NOT NULL CHECK(image_type IN ('original','generated','reconstructed','revealed')),
          file_path TEXT NOT NULL,
          filename TEXT NOT NULL,
          hash TEXT,
          width INTEGER,
          height INTEGER,
          format TEXT,
          file_size INTEGER,
          model TEXT,
          prompt TEXT,
          seed TEXT,
          generation_params TEXT,
          quality_score REAL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (project_id) REFERENCES projects(id),
          FOREIGN KEY (user_id) REFERENCES users(id)
        );
        INSERT INTO visual_images_temp SELECT * FROM visual_images;
        DROP TABLE visual_images;
        ALTER TABLE visual_images_temp RENAME TO visual_images;
      `);
      db.pragma('foreign_keys = ON');
    }

    const asInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='analysis_sessions'").get();
    if (asInfo && asInfo.sql && !asInfo.sql.includes("'face_reveal'")) {
      db.pragma('foreign_keys = OFF');
      db.exec(`
        CREATE TABLE analysis_sessions_temp (
          id TEXT PRIMARY KEY,
          project_id TEXT,
          user_id TEXT NOT NULL,
          mode TEXT NOT NULL CHECK(mode IN ('reference','reference_free','reconstruction','face_reveal')),
          status TEXT DEFAULT 'pending' CHECK(status IN ('pending','processing','completed','failed')),
          original_image_id TEXT,
          generated_image_id TEXT,
          reconstructed_image_id TEXT,
          started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          completed_at DATETIME,
          processing_time_ms INTEGER,
          FOREIGN KEY (project_id) REFERENCES projects(id),
          FOREIGN KEY (user_id) REFERENCES users(id),
          FOREIGN KEY (original_image_id) REFERENCES visual_images(id),
          FOREIGN KEY (generated_image_id) REFERENCES visual_images(id),
          FOREIGN KEY (reconstructed_image_id) REFERENCES visual_images(id)
        );
        INSERT INTO analysis_sessions_temp SELECT * FROM analysis_sessions;
        DROP TABLE analysis_sessions;
        ALTER TABLE analysis_sessions_temp RENAME TO analysis_sessions;
      `);
      db.pragma('foreign_keys = ON');
    }
  } catch (migErr) {
    console.error('Database migration warning:', migErr.message);
  }

  // Seed a default user if none exists
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (userCount.count === 0) {
    const id = uuidv4();
    db.prepare(`
      INSERT INTO users (id, username, email, password_hash, role, avatar_url)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, 'researcher', 'researcher@hallucination.ai', 'hashed_password', 'admin',
      'https://api.dicebear.com/7.x/avataaars/svg?seed=researcher');

    // Seed a default project
    const projectId = uuidv4();
    db.prepare(`
      INSERT INTO projects (id, name, description, user_id, tags)
      VALUES (?, ?, ?, ?, ?)
    `).run(projectId, 'Visual Hallucination Research',
      'Primary research project for multimodal visual hallucination detection and analysis',
      id, '["hallucination","visual","research"]');
  }
}

function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}

module.exports = { getDb, closeDb, DB_PATH };
