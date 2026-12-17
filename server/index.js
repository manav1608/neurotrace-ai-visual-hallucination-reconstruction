const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('./database');
const {
  ImagePreprocessor,
  FaceAnalyzer,
  ObjectDetector,
  SceneAnalyzer,
  PixelAnalyzer,
  AnomalyDetector,
  ReconstructionEngine,
  FaceRevealEngine,
  HallucinationScorer,
} = require('./visual-engine');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE'] }
});

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Create uploads directory
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const RESULTS_DIR = path.join(__dirname, 'results');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
if (!fs.existsSync(RESULTS_DIR)) fs.mkdirSync(RESULTS_DIR, { recursive: true });

// Serve static files
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/results', express.static(RESULTS_DIR));

// Multer config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

// ============================================================
// WEBSOCKET - Real-time Sync
// ============================================================

const connectedUsers = new Map();

io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  socket.on('register', (userId) => {
    connectedUsers.set(socket.id, userId);
    socket.join(`user:${userId}`);
    broadcastUserStatus();
  });

  socket.on('join_project', (projectId) => {
    socket.join(`project:${projectId}`);
  });

  socket.on('disconnect', () => {
    connectedUsers.delete(socket.id);
    broadcastUserStatus();
    console.log(`Client disconnected: ${socket.id}`);
  });
});

function broadcastUserStatus() {
  const activeUsers = [...new Set(connectedUsers.values())];
  io.emit('active_users', { count: activeUsers.length, users: activeUsers });
}

function emitToUser(userId, event, data) {
  io.to(`user:${userId}`).emit(event, data);
}

function emitToProject(projectId, event, data) {
  io.to(`project:${projectId}`).emit(event, data);
}

function emitToAll(event, data) {
  io.emit(event, data);
}

// ============================================================
// AUTH & USER ROUTES
// ============================================================

app.get('/api/auth/me', (req, res) => {
  const db = getDb();
  const user = db.prepare('SELECT * FROM users LIMIT 1').get();
  if (!user) return res.status(404).json({ error: 'No user found' });
  res.json(user);
});

app.put('/api/auth/me', (req, res) => {
  const db = getDb();
  const { username, email } = req.body;
  db.prepare('UPDATE users SET username = ?, email = ? WHERE id = (SELECT id FROM users LIMIT 1)')
    .run(username, email);
  const user = db.prepare('SELECT * FROM users LIMIT 1').get();
  res.json(user);
});

// ============================================================
// PROJECT ROUTES
// ============================================================

app.get('/api/projects', (req, res) => {
  const db = getDb();
  const projects = db.prepare(`
    SELECT p.*, 
      (SELECT COUNT(*) FROM analysis_sessions WHERE project_id = p.id) as analysis_count,
      (SELECT COUNT(*) FROM visual_images WHERE project_id = p.id) as image_count
    FROM projects p ORDER BY p.updated_at DESC
  `).all();
  res.json(projects);
});

app.post('/api/projects', (req, res) => {
  const db = getDb();
  const { name, description, tags } = req.body;
  const user = db.prepare('SELECT id FROM users LIMIT 1').get();
  const id = uuidv4();

  db.prepare(`
    INSERT INTO projects (id, name, description, user_id, tags)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, name, description || '', user.id, JSON.stringify(tags || []));

  db.prepare('UPDATE users SET total_projects = total_projects + 1 WHERE id = ?').run(user.id);

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);

  logAnalytics(user.id, 'create_project', 'project', id);
  emitToAll('project_created', project);

  res.json(project);
});

app.get('/api/projects/:id', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json(project);
});

app.put('/api/projects/:id', (req, res) => {
  const db = getDb();
  const { name, description, status, tags } = req.body;
  db.prepare(`
    UPDATE projects SET name = ?, description = ?, status = ?, tags = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(name, description, status, JSON.stringify(tags || []), req.params.id);

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  emitToAll('project_updated', project);
  res.json(project);
});

app.delete('/api/projects/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  emitToAll('project_deleted', { id: req.params.id });
  res.json({ success: true });
});

// ============================================================
// IMAGE UPLOAD ROUTES
// ============================================================

app.post('/api/images/upload', upload.single('image'), async (req, res) => {
  try {
    const db = getDb();
    const user = db.prepare('SELECT id FROM users LIMIT 1').get();
    const { image_type, project_id, model, prompt, seed } = req.body;
    const file = req.file;

    if (!file) return res.status(400).json({ error: 'No image uploaded' });

    // Preprocess image
    const imageInfo = await ImagePreprocessor.process(file.path);
    const id = uuidv4();

    db.prepare(`
      INSERT INTO visual_images (id, project_id, user_id, image_type, file_path, filename, hash,
        width, height, format, file_size, model, prompt, seed, quality_score)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, project_id || null, user.id, image_type || 'generated',
      file.path, file.originalname, imageInfo.hash,
      imageInfo.width, imageInfo.height, imageInfo.format,
      imageInfo.fileSize, model || null, prompt || null, seed || null,
      imageInfo.quality);

    const imageRecord = db.prepare('SELECT * FROM visual_images WHERE id = ?').get(id);

    logAnalytics(user.id, 'upload_image', 'image', id, { image_type, format: imageInfo.format });
    emitToAll('image_uploaded', { ...imageRecord, info: imageInfo });

    res.json({
      ...imageRecord,
      info: imageInfo,
      url: `/uploads/${path.basename(file.path)}`,
    });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/images', (req, res) => {
  const db = getDb();
  const { project_id, image_type } = req.query;
  let query = 'SELECT * FROM visual_images WHERE 1=1';
  const params = [];
  if (project_id) { query += ' AND project_id = ?'; params.push(project_id); }
  if (image_type) { query += ' AND image_type = ?'; params.push(image_type); }
  query += ' ORDER BY created_at DESC';
  res.json(db.prepare(query).all(...params));
});

app.get('/api/images/:id', (req, res) => {
  const db = getDb();
  const image = db.prepare('SELECT * FROM visual_images WHERE id = ?').get(req.params.id);
  if (!image) return res.status(404).json({ error: 'Image not found' });
  res.json({ ...image, url: `/uploads/${path.basename(image.file_path)}` });
});

// ============================================================
// REFERENCE-BASED COMPARISON (MODE A)
// ============================================================

app.post('/api/visual/compare', upload.fields([
  { name: 'original_image', maxCount: 1 },
  { name: 'generated_image', maxCount: 1 }
]), async (req, res) => {
  const startTime = Date.now();
  try {
    const db = getDb();
    const user = db.prepare('SELECT id FROM users LIMIT 1').get();
    const { project_id, prompt } = req.body;

    const originalFile = req.files?.original_image?.[0];
    const generatedFile = req.files?.generated_image?.[0];

    if (!originalFile || !generatedFile) {
      return res.status(400).json({ error: 'Both original and generated images required' });
    }

    const sessionId = uuidv4();

    // Emit processing started
    emitToAll('analysis_started', { session_id: sessionId, mode: 'reference', status: 'processing' });

    // Step 1: Preprocess both images
    emitToAll('analysis_progress', { session_id: sessionId, step: 'preprocessing', progress: 10 });
    const [originalInfo, generatedInfo] = await Promise.all([
      ImagePreprocessor.process(originalFile.path),
      ImagePreprocessor.process(generatedFile.path),
    ]);

    // Store images
    const originalImageId = uuidv4();
    const generatedImageId = uuidv4();

    db.prepare(`
      INSERT INTO visual_images (id, project_id, user_id, image_type, file_path, filename, hash,
        width, height, format, file_size, quality_score)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(originalImageId, project_id || null, user.id, 'original',
      originalFile.path, originalFile.originalname, originalInfo.hash,
      originalInfo.width, originalInfo.height, originalInfo.format,
      originalInfo.fileSize, originalInfo.quality);

    db.prepare(`
      INSERT INTO visual_images (id, project_id, user_id, image_type, file_path, filename, hash,
        width, height, format, file_size, prompt, quality_score)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(generatedImageId, project_id || null, user.id, 'generated',
      generatedFile.path, generatedFile.originalname, generatedInfo.hash,
      generatedInfo.width, generatedInfo.height, generatedInfo.format,
      generatedInfo.fileSize, prompt || null, generatedInfo.quality);

    // Create session
    db.prepare(`
      INSERT INTO analysis_sessions (id, project_id, user_id, mode, status, original_image_id, generated_image_id)
      VALUES (?, ?, ?, 'reference', 'processing', ?, ?)
    `).run(sessionId, project_id || null, user.id, originalImageId, generatedImageId);

    // Step 2: Face Analysis
    emitToAll('analysis_progress', { session_id: sessionId, step: 'face_analysis', progress: 25 });
    const [originalFaces, generatedFaces] = await Promise.all([
      FaceAnalyzer.detectFaces(originalFile.path, originalInfo),
      FaceAnalyzer.detectFaces(generatedFile.path, generatedInfo),
    ]);

    let faceComparison = null;
    if (originalFaces.length > 0 && generatedFaces.length > 0) {
      faceComparison = FaceAnalyzer.compareFaces(originalFaces[0], generatedFaces[0]);
    }

    // Store faces
    for (const face of originalFaces) {
      db.prepare(`
        INSERT INTO visual_faces (id, image_id, session_id, face_index, bbox_x, bbox_y, bbox_w, bbox_h,
          confidence, landmarks, embedding, attributes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(uuidv4(), originalImageId, sessionId, face.face_index,
        face.bbox.x, face.bbox.y, face.bbox.w, face.bbox.h,
        face.confidence, JSON.stringify(face.landmarks),
        JSON.stringify(face.embedding.slice(0, 16)), // Store truncated for DB
        JSON.stringify(face.attributes));
    }

    for (const face of generatedFaces) {
      db.prepare(`
        INSERT INTO visual_faces (id, image_id, session_id, face_index, bbox_x, bbox_y, bbox_w, bbox_h,
          confidence, landmarks, embedding, attributes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(uuidv4(), generatedImageId, sessionId, face.face_index,
        face.bbox.x, face.bbox.y, face.bbox.w, face.bbox.h,
        face.confidence, JSON.stringify(face.landmarks),
        JSON.stringify(face.embedding.slice(0, 16)),
        JSON.stringify(face.attributes));
    }

    // Step 3: Object Analysis
    emitToAll('analysis_progress', { session_id: sessionId, step: 'object_analysis', progress: 45 });
    const [originalObjects, generatedObjects] = await Promise.all([
      ObjectDetector.detectObjects(originalFile.path, originalInfo),
      ObjectDetector.detectObjects(generatedFile.path, generatedInfo),
    ]);

    const objectComparison = ObjectDetector.compareObjects(originalObjects, generatedObjects);

    // Store objects
    for (const obj of originalObjects) {
      db.prepare(`
        INSERT INTO visual_objects (id, image_id, session_id, class_name, bbox_x, bbox_y, bbox_w, bbox_h,
          confidence, embedding, attributes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(uuidv4(), originalImageId, sessionId, obj.class_name,
        obj.bbox.x, obj.bbox.y, obj.bbox.w, obj.bbox.h,
        obj.confidence, JSON.stringify(obj.embedding.slice(0, 16)),
        JSON.stringify(obj.attributes));
    }

    for (const obj of generatedObjects) {
      db.prepare(`
        INSERT INTO visual_objects (id, image_id, session_id, class_name, bbox_x, bbox_y, bbox_w, bbox_h,
          confidence, embedding, attributes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(uuidv4(), generatedImageId, sessionId, obj.class_name,
        obj.bbox.x, obj.bbox.y, obj.bbox.w, obj.bbox.h,
        obj.confidence, JSON.stringify(obj.embedding.slice(0, 16)),
        JSON.stringify(obj.attributes));
    }

    // Step 4: Scene Analysis
    emitToAll('analysis_progress', { session_id: sessionId, step: 'scene_analysis', progress: 60 });
    const [originalScene, generatedScene] = await Promise.all([
      SceneAnalyzer.analyzeScene(originalFile.path, originalInfo),
      SceneAnalyzer.analyzeScene(generatedFile.path, generatedInfo),
    ]);

    const sceneComparison = SceneAnalyzer.compareScenes(originalScene, generatedScene);

    // Step 5: Pixel/Perceptual Analysis
    emitToAll('analysis_progress', { session_id: sessionId, step: 'pixel_analysis', progress: 75 });
    const pixelComparison = await PixelAnalyzer.compare(originalFile.path, generatedFile.path);

    // Generate difference heatmap
    const heatmapPath = path.join(RESULTS_DIR, `heatmap_${sessionId}.png`);
    await PixelAnalyzer.generateDiffImage(originalFile.path, generatedFile.path, heatmapPath);

    // Step 6: Compute Overall Score
    emitToAll('analysis_progress', { session_id: sessionId, step: 'scoring', progress: 90 });
    const hallucinationScore = HallucinationScorer.computeReferenceScore(
      faceComparison, objectComparison, sceneComparison, pixelComparison
    );

    // Build change details
    const changeDetails = [];
    if (faceComparison?.attribute_changes) {
      for (const ac of faceComparison.attribute_changes) {
        changeDetails.push({
          type: 'face_attribute',
          attribute: ac.attribute,
          original: String(ac.original),
          generated: String(ac.generated),
        });
      }
    }
    for (const added of objectComparison.added) {
      changeDetails.push({
        type: 'object_added',
        object: added.class_name,
        bbox: added.bbox,
      });
    }
    for (const removed of objectComparison.removed) {
      changeDetails.push({
        type: 'object_removed',
        object: removed.class_name,
        bbox: removed.bbox,
      });
    }

    // Store comparison result
    const comparisonId = uuidv4();
    db.prepare(`
      INSERT INTO visual_comparisons (id, session_id, face_identity_similarity, face_landmark_change,
        face_attribute_changes, face_consistency_score, object_added, object_removed, object_moved,
        object_changed, object_consistency_score, scene_similarity, scene_layout_change,
        scene_consistency_score, pixel_difference, ssim, lpips, perceptual_similarity,
        semantic_similarity, overall_visual_change, overall_visual_consistency, change_details, heatmap_path)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      comparisonId, sessionId,
      faceComparison?.identity_similarity || null,
      faceComparison?.landmark_change || null,
      faceComparison?.attribute_change_count || 0,
      faceComparison?.face_consistency_score || null,
      objectComparison.summary.added_count,
      objectComparison.summary.removed_count,
      objectComparison.summary.moved_count,
      objectComparison.summary.changed_count,
      objectComparison.object_consistency_score,
      sceneComparison.embedding_similarity,
      sceneComparison.scene_change,
      sceneComparison.scene_consistency_score,
      pixelComparison.pixel_difference,
      pixelComparison.ssim,
      pixelComparison.lpips,
      pixelComparison.perceptual_similarity,
      hallucinationScore.component_scores.perceptual_consistency,
      hallucinationScore.visual_change,
      hallucinationScore.visual_consistency,
      JSON.stringify(changeDetails),
      heatmapPath
    );

    const processingTime = Date.now() - startTime;

    // Update session
    db.prepare(`
      UPDATE analysis_sessions SET status = 'completed', completed_at = CURRENT_TIMESTAMP,
        processing_time_ms = ? WHERE id = ?
    `).run(processingTime, sessionId);

    // Update user stats
    db.prepare('UPDATE users SET total_analyses = total_analyses + 1, last_active = CURRENT_TIMESTAMP WHERE id = ?')
      .run(user.id);

    // Analytics
    logAnalytics(user.id, 'reference_analysis', 'session', sessionId, {
      processing_time: processingTime,
      visual_change: hallucinationScore.visual_change,
    });

    // Build response
    const result = {
      session_id: sessionId,
      mode: 'reference',
      status: 'completed',
      processing_time_ms: processingTime,
      original_image: {
        id: originalImageId,
        url: `/uploads/${path.basename(originalFile.path)}`,
        info: originalInfo,
      },
      generated_image: {
        id: generatedImageId,
        url: `/uploads/${path.basename(generatedFile.path)}`,
        info: generatedInfo,
      },
      face_analysis: {
        original_faces: originalFaces.length,
        generated_faces: generatedFaces.length,
        comparison: faceComparison,
      },
      object_analysis: {
        original_objects: originalObjects.map(o => ({ class: o.class_name, bbox: o.bbox, confidence: o.confidence })),
        generated_objects: generatedObjects.map(o => ({ class: o.class_name, bbox: o.bbox, confidence: o.confidence })),
        comparison: objectComparison.summary,
        count_changes: objectComparison.count_changes,
      },
      scene_analysis: {
        original_scene: originalScene.scene_type?.type || 'outdoor_nature',
        generated_scene: generatedScene.scene_type?.type || 'outdoor_nature',
        comparison: sceneComparison,
      },
      pixel_analysis: pixelComparison,
      hallucination_score: hallucinationScore,
      change_details: changeDetails,
      heatmap_url: `/results/heatmap_${sessionId}.png`,
    };

    emitToAll('analysis_completed', result);
    emitToAll('analysis_progress', { session_id: sessionId, step: 'completed', progress: 100 });

    res.json(result);
  } catch (err) {
    console.error('Comparison error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// REFERENCE-FREE ANALYSIS (MODE B)
// ============================================================

app.post('/api/visual/analyze', upload.single('generated_image'), async (req, res) => {
  const startTime = Date.now();
  try {
    const db = getDb();
    const user = db.prepare('SELECT id FROM users LIMIT 1').get();
    const { project_id } = req.body;
    const file = req.file;

    if (!file) return res.status(400).json({ error: 'Generated image required' });

    const sessionId = uuidv4();
    emitToAll('analysis_started', { session_id: sessionId, mode: 'reference_free', status: 'processing' });

    // Preprocess
    emitToAll('analysis_progress', { session_id: sessionId, step: 'preprocessing', progress: 10 });
    const imageInfo = await ImagePreprocessor.process(file.path);

    // Store image
    const imageId = uuidv4();
    db.prepare(`
      INSERT INTO visual_images (id, project_id, user_id, image_type, file_path, filename, hash,
        width, height, format, file_size, quality_score)
      VALUES (?, ?, ?, 'generated', ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(imageId, project_id || null, user.id,
      file.path, file.originalname, imageInfo.hash,
      imageInfo.width, imageInfo.height, imageInfo.format,
      imageInfo.fileSize, imageInfo.quality);

    // Create session
    db.prepare(`
      INSERT INTO analysis_sessions (id, project_id, user_id, mode, status, generated_image_id)
      VALUES (?, ?, ?, 'reference_free', 'processing', ?)
    `).run(sessionId, project_id || null, user.id, imageId);

    // Run anomaly detection
    emitToAll('analysis_progress', { session_id: sessionId, step: 'anomaly_detection', progress: 30 });
    const anomalyResult = await AnomalyDetector.analyze(file.path, imageInfo);

    // Also run face/object/scene detection for additional context
    emitToAll('analysis_progress', { session_id: sessionId, step: 'face_analysis', progress: 50 });
    const faces = await FaceAnalyzer.detectFaces(file.path, imageInfo);

    emitToAll('analysis_progress', { session_id: sessionId, step: 'object_analysis', progress: 65 });
    const objects = await ObjectDetector.detectObjects(file.path, imageInfo);

    emitToAll('analysis_progress', { session_id: sessionId, step: 'scene_analysis', progress: 80 });
    const scene = await SceneAnalyzer.analyzeScene(file.path, imageInfo);

    // Store anomalies
    for (const region of anomalyResult.suspicious_regions) {
      db.prepare(`
        INSERT INTO visual_anomalies (id, session_id, image_id, anomaly_type,
          bbox_x, bbox_y, bbox_w, bbox_h, score, severity, explanation)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(uuidv4(), sessionId, imageId, region.type,
        region.bbox[0], region.bbox[1], region.bbox[2], region.bbox[3],
        region.score, region.severity, region.explanation);
    }

    // Store score
    const scoreId = uuidv4();
    db.prepare(`
      INSERT INTO reference_free_scores (id, session_id, hallucination_risk, risk_level,
        face_anomaly_score, hand_anomaly_score, object_anomaly_score, scene_anomaly_score,
        text_anomaly_score, vlm_consistency_score, suspicious_regions)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(scoreId, sessionId,
      anomalyResult.hallucination_risk,
      anomalyResult.risk_level,
      anomalyResult.face_anomaly.score,
      anomalyResult.hand_anomaly.score,
      anomalyResult.object_anomaly.score,
      anomalyResult.scene_anomaly.score,
      anomalyResult.text_anomaly.score,
      1 - anomalyResult.artifact_score,
      JSON.stringify(anomalyResult.suspicious_regions));

    const processingTime = Date.now() - startTime;

    // Update session
    db.prepare(`
      UPDATE analysis_sessions SET status = 'completed', completed_at = CURRENT_TIMESTAMP,
        processing_time_ms = ? WHERE id = ?
    `).run(processingTime, sessionId);

    db.prepare('UPDATE users SET total_analyses = total_analyses + 1, last_active = CURRENT_TIMESTAMP WHERE id = ?')
      .run(user.id);

    logAnalytics(user.id, 'reference_free_analysis', 'session', sessionId, {
      processing_time: processingTime,
      hallucination_risk: anomalyResult.hallucination_risk,
    });

    const result = {
      session_id: sessionId,
      mode: 'reference_free',
      status: 'completed',
      processing_time_ms: processingTime,
      image: {
        id: imageId,
        url: `/uploads/${path.basename(file.path)}`,
        info: imageInfo,
      },
      hallucination_risk: anomalyResult.hallucination_risk,
      risk_level: anomalyResult.risk_level,
      anomaly_scores: {
        face: anomalyResult.face_anomaly.score,
        hand: anomalyResult.hand_anomaly.score,
        object: anomalyResult.object_anomaly.score,
        scene: anomalyResult.scene_anomaly.score,
        text: anomalyResult.text_anomaly.score,
        artifact: anomalyResult.artifact_score,
      },
      suspicious_regions: anomalyResult.suspicious_regions,
      total_anomalies: anomalyResult.total_anomalies,
      detected_content: {
        faces: faces.length,
        objects: objects.map(o => ({ class: o.class_name, confidence: o.confidence })),
        scene_type: scene.scene_type?.type || 'general',
      },
    };

    emitToAll('analysis_completed', result);
    emitToAll('analysis_progress', { session_id: sessionId, step: 'completed', progress: 100 });

    res.json(result);
  } catch (err) {
    console.error('Analysis error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// RECONSTRUCTION (FEATURE 2)
// ============================================================

app.post('/api/visual/reconstruct', upload.single('generated_image'), async (req, res) => {
  const startTime = Date.now();
  try {
    const db = getDb();
    const user = db.prepare('SELECT id FROM users LIMIT 1').get();
    const { project_id, model, prompt, seed } = req.body;
    const file = req.file;

    if (!file) return res.status(400).json({ error: 'Generated image required' });

    const sessionId = uuidv4();
    emitToAll('analysis_started', { session_id: sessionId, mode: 'reconstruction', status: 'processing' });

    // Preprocess
    emitToAll('analysis_progress', { session_id: sessionId, step: 'preprocessing', progress: 10 });
    const imageInfo = await ImagePreprocessor.process(file.path);

    // Store generated image
    const generatedImageId = uuidv4();
    db.prepare(`
      INSERT INTO visual_images (id, project_id, user_id, image_type, file_path, filename, hash,
        width, height, format, file_size, model, prompt, seed, quality_score)
      VALUES (?, ?, ?, 'generated', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(generatedImageId, project_id || null, user.id,
      file.path, file.originalname, imageInfo.hash,
      imageInfo.width, imageInfo.height, imageInfo.format,
      imageInfo.fileSize, model || null, prompt || null, seed || null,
      imageInfo.quality);

    // Create session
    db.prepare(`
      INSERT INTO analysis_sessions (id, project_id, user_id, mode, status, generated_image_id)
      VALUES (?, ?, ?, 'reconstruction', 'processing', ?)
    `).run(sessionId, project_id || null, user.id, generatedImageId);

    // Run reconstruction
    emitToAll('analysis_progress', { session_id: sessionId, step: 'encoding', progress: 30 });
    emitToAll('analysis_progress', { session_id: sessionId, step: 'latent_inversion', progress: 50 });
    emitToAll('analysis_progress', { session_id: sessionId, step: 'reconstruction', progress: 70 });

    const reconstructionResult = await ReconstructionEngine.reconstruct(
      file.path, RESULTS_DIR, { model, prompt, seed }
    );

    // Store reconstructed image
    const reconstructedImageId = uuidv4();
    const reconstructedInfo = await ImagePreprocessor.process(reconstructionResult.reconstructed_path);

    db.prepare(`
      INSERT INTO visual_images (id, project_id, user_id, image_type, file_path, filename, hash,
        width, height, format, file_size, quality_score)
      VALUES (?, ?, ?, 'reconstructed', ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(reconstructedImageId, project_id || null, user.id,
      reconstructionResult.reconstructed_path, 'reconstructed.png', reconstructedInfo.hash,
      reconstructedInfo.width, reconstructedInfo.height, reconstructedInfo.format,
      reconstructedInfo.fileSize, reconstructedInfo.quality);

    // Update session
    db.prepare('UPDATE analysis_sessions SET reconstructed_image_id = ? WHERE id = ?')
      .run(reconstructedImageId, sessionId);

    // Store reconstruction result
    emitToAll('analysis_progress', { session_id: sessionId, step: 'computing_metrics', progress: 85 });
    const resultId = uuidv4();
    db.prepare(`
      INSERT INTO reconstruction_results (id, session_id, generated_image_id, reconstructed_image_id,
        reconstruction_mode, ssim, lpips, mse, psnr, semantic_similarity, face_similarity,
        object_preservation, reconstruction_error, reconstruction_quality)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(resultId, sessionId, generatedImageId, reconstructedImageId,
      reconstructionResult.reconstruction_mode,
      reconstructionResult.metrics.ssim,
      reconstructionResult.metrics.lpips,
      reconstructionResult.metrics.mse,
      reconstructionResult.metrics.psnr,
      reconstructionResult.metrics.semantic_similarity,
      reconstructionResult.metrics.face_similarity,
      reconstructionResult.metrics.object_preservation,
      reconstructionResult.metrics.reconstruction_error,
      reconstructionResult.metrics.reconstruction_quality);

    const processingTime = Date.now() - startTime;

    db.prepare(`
      UPDATE analysis_sessions SET status = 'completed', completed_at = CURRENT_TIMESTAMP,
        processing_time_ms = ? WHERE id = ?
    `).run(processingTime, sessionId);

    db.prepare('UPDATE users SET total_analyses = total_analyses + 1, last_active = CURRENT_TIMESTAMP WHERE id = ?')
      .run(user.id);

    logAnalytics(user.id, 'reconstruction_analysis', 'session', sessionId, {
      processing_time: processingTime,
      reconstruction_quality: reconstructionResult.metrics.reconstruction_quality,
    });

    const result = {
      session_id: sessionId,
      mode: 'reconstruction',
      status: 'completed',
      processing_time_ms: processingTime,
      generated_image: {
        id: generatedImageId,
        url: `/uploads/${path.basename(file.path)}`,
        info: imageInfo,
      },
      reconstructed_image: {
        id: reconstructedImageId,
        url: `/results/${path.basename(reconstructionResult.reconstructed_path)}`,
        info: reconstructedInfo,
      },
      reconstruction_metrics: reconstructionResult.metrics,
      reconstruction_mode: reconstructionResult.reconstruction_mode,
      latent_dimension: reconstructionResult.latent_dimension,
    };

    emitToAll('analysis_completed', result);
    emitToAll('analysis_progress', { session_id: sessionId, step: 'completed', progress: 100 });

    res.json(result);
  } catch (err) {
    console.error('Reconstruction error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// FACE REVEAL — Occlusion Removal & Filter Stripping
// ============================================================

app.post('/api/visual/face-reveal', upload.single('image'), async (req, res) => {
  const startTime = Date.now();
  try {
    const db = getDb();
    const user = db.prepare('SELECT id FROM users LIMIT 1').get();
    const { project_id, mode } = req.body;
    const file = req.file;

    if (!file) return res.status(400).json({ error: 'Image with face required' });

    const sessionId = uuidv4();
    emitToAll('analysis_started', { session_id: sessionId, mode: 'face_reveal', status: 'processing' });

    // Step 1: Preprocess
    emitToAll('analysis_progress', { session_id: sessionId, step: 'preprocessing', progress: 10 });
    const imageInfo = await ImagePreprocessor.process(file.path);

    // Store source image
    const sourceImageId = uuidv4();
    db.prepare(`
      INSERT INTO visual_images (id, project_id, user_id, image_type, file_path, filename, hash,
        width, height, format, file_size, quality_score)
      VALUES (?, ?, ?, 'generated', ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(sourceImageId, project_id || null, user.id,
      file.path, file.originalname, imageInfo.hash,
      imageInfo.width, imageInfo.height, imageInfo.format,
      imageInfo.fileSize, imageInfo.quality);

    // Create session
    db.prepare(`
      INSERT INTO analysis_sessions (id, project_id, user_id, mode, status, generated_image_id)
      VALUES (?, ?, ?, 'face_reveal', 'processing', ?)
    `).run(sessionId, project_id || null, user.id, sourceImageId);

    // Step 2: Face detection
    emitToAll('analysis_progress', { session_id: sessionId, step: 'face_detection', progress: 20 });

    // Step 3: Occlusion & filter analysis
    emitToAll('analysis_progress', { session_id: sessionId, step: 'occlusion_detection', progress: 35 });

    // Step 4: Inpainting / de-filtering
    emitToAll('analysis_progress', { session_id: sessionId, step: 'face_reveal_generation', progress: 55 });

    // Step 5: Quality metrics
    emitToAll('analysis_progress', { session_id: sessionId, step: 'computing_metrics', progress: 75 });

    const revealResult = await FaceRevealEngine.reveal(file.path, RESULTS_DIR, { mode: mode || 'auto' });

    // Store revealed image
    const revealedImageId = uuidv4();
    const revealedInfo = await ImagePreprocessor.process(revealResult.revealed_path);

    db.prepare(`
      INSERT INTO visual_images (id, project_id, user_id, image_type, file_path, filename, hash,
        width, height, format, file_size, quality_score)
      VALUES (?, ?, ?, 'revealed', ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(revealedImageId, project_id || null, user.id,
      revealResult.revealed_path, 'face_revealed.png', revealedInfo.hash,
      revealedInfo.width, revealedInfo.height, revealedInfo.format,
      revealedInfo.fileSize, revealedInfo.quality);

    // Update session with revealed image
    db.prepare('UPDATE analysis_sessions SET reconstructed_image_id = ? WHERE id = ?')
      .run(revealedImageId, sessionId);

    // Store face reveal result
    emitToAll('analysis_progress', { session_id: sessionId, step: 'storing_results', progress: 90 });
    const resultId = uuidv4();
    db.prepare(`
      INSERT INTO face_reveal_results (id, session_id, source_image_id, revealed_image_id,
        reveal_mode, face_bbox, face_confidence, occlusions, filters,
        occlusion_count, filter_count, occlusion_coverage,
        face_reveal_score, reveal_quality, ssim, psnr, mse, heatmap_path)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      resultId, sessionId, sourceImageId, revealedImageId,
      revealResult.reveal_mode,
      JSON.stringify(revealResult.face_bbox),
      revealResult.face_confidence,
      JSON.stringify(revealResult.occlusions),
      JSON.stringify(revealResult.filters),
      revealResult.metrics.occlusion_count,
      revealResult.metrics.filter_count,
      revealResult.metrics.occlusion_coverage,
      revealResult.metrics.face_reveal_score,
      revealResult.metrics.reveal_quality,
      revealResult.metrics.ssim,
      revealResult.metrics.psnr,
      revealResult.metrics.mse,
      revealResult.heatmap_path
    );

    const processingTime = Date.now() - startTime;

    db.prepare(`
      UPDATE analysis_sessions SET status = 'completed', completed_at = CURRENT_TIMESTAMP,
        processing_time_ms = ? WHERE id = ?
    `).run(processingTime, sessionId);

    db.prepare('UPDATE users SET total_analyses = total_analyses + 1, last_active = CURRENT_TIMESTAMP WHERE id = ?')
      .run(user.id);

    logAnalytics(user.id, 'face_reveal_analysis', 'session', sessionId, {
      processing_time: processingTime,
      occlusion_count: revealResult.metrics.occlusion_count,
      filter_count: revealResult.metrics.filter_count,
      reveal_quality: revealResult.metrics.reveal_quality,
    });

    const result = {
      session_id: sessionId,
      mode: 'face_reveal',
      status: 'completed',
      processing_time_ms: processingTime,
      source_image: {
        id: sourceImageId,
        url: `/uploads/${path.basename(file.path)}`,
        info: imageInfo,
      },
      revealed_image: {
        id: revealedImageId,
        url: `/results/${path.basename(revealResult.revealed_path)}`,
        info: revealedInfo,
      },
      heatmap_url: `/results/${path.basename(revealResult.heatmap_path)}`,
      face_bbox: revealResult.face_bbox,
      face_confidence: revealResult.face_confidence,
      occlusions: revealResult.occlusions,
      filters: revealResult.filters,
      reveal_metrics: revealResult.metrics,
      reveal_mode: revealResult.reveal_mode,
    };

    emitToAll('analysis_completed', result);
    emitToAll('analysis_progress', { session_id: sessionId, step: 'completed', progress: 100 });

    res.json(result);
  } catch (err) {
    console.error('Face reveal error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// ANALYSIS SESSIONS & HISTORY
// ============================================================

app.get('/api/sessions', (req, res) => {
  const db = getDb();
  const { project_id, mode, status, limit } = req.query;
  let query = `
    SELECT s.*, 
      oi.file_path as original_path,
      gi.file_path as generated_path,
      ri.file_path as reconstructed_path
    FROM analysis_sessions s
    LEFT JOIN visual_images oi ON s.original_image_id = oi.id
    LEFT JOIN visual_images gi ON s.generated_image_id = gi.id
    LEFT JOIN visual_images ri ON s.reconstructed_image_id = ri.id
    WHERE 1=1
  `;
  const params = [];
  if (project_id) { query += ' AND s.project_id = ?'; params.push(project_id); }
  if (mode) { query += ' AND s.mode = ?'; params.push(mode); }
  if (status) { query += ' AND s.status = ?'; params.push(status); }
  query += ` ORDER BY s.started_at DESC LIMIT ?`;
  params.push(parseInt(limit) || 50);

  const sessions = db.prepare(query).all(...params);
  // Add URLs
  const results = sessions.map(s => ({
    ...s,
    original_url: s.original_path ? `/uploads/${path.basename(s.original_path)}` : null,
    generated_url: s.generated_path ? `/uploads/${path.basename(s.generated_path)}` : null,
    reconstructed_url: s.reconstructed_path ? `/results/${path.basename(s.reconstructed_path)}` : null,
  }));

  res.json(results);
});

app.get('/api/sessions/:id', (req, res) => {
  const db = getDb();
  const session = db.prepare('SELECT * FROM analysis_sessions WHERE id = ?').get(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });

  let details = {};

  if (session.mode === 'reference') {
    details.comparison = db.prepare('SELECT * FROM visual_comparisons WHERE session_id = ?').get(req.params.id);
    if (details.comparison?.change_details) {
      details.comparison.change_details = JSON.parse(details.comparison.change_details);
    }
    if (details.comparison?.heatmap_path) {
      details.comparison.heatmap_url = `/results/${path.basename(details.comparison.heatmap_path)}`;
    }
  } else if (session.mode === 'reference_free') {
    details.score = db.prepare('SELECT * FROM reference_free_scores WHERE session_id = ?').get(req.params.id);
    details.anomalies = db.prepare('SELECT * FROM visual_anomalies WHERE session_id = ?').all(req.params.id);
    if (details.score?.suspicious_regions) {
      details.score.suspicious_regions = JSON.parse(details.score.suspicious_regions);
    }
  } else if (session.mode === 'reconstruction') {
    details.reconstruction = db.prepare('SELECT * FROM reconstruction_results WHERE session_id = ?').get(req.params.id);
  } else if (session.mode === 'face_reveal') {
    details.face_reveal = db.prepare('SELECT * FROM face_reveal_results WHERE session_id = ?').get(req.params.id);
    if (details.face_reveal?.occlusions) details.face_reveal.occlusions = JSON.parse(details.face_reveal.occlusions);
    if (details.face_reveal?.filters) details.face_reveal.filters = JSON.parse(details.face_reveal.filters);
    if (details.face_reveal?.face_bbox) details.face_reveal.face_bbox = JSON.parse(details.face_reveal.face_bbox);
    if (details.face_reveal?.heatmap_path) details.face_reveal.heatmap_url = `/results/${path.basename(details.face_reveal.heatmap_path)}`;
  }

  details.faces = db.prepare('SELECT * FROM visual_faces WHERE session_id = ?').all(req.params.id);
  details.objects = db.prepare('SELECT * FROM visual_objects WHERE session_id = ?').all(req.params.id);

  res.json({ ...session, details });
});

// ============================================================
// ANALYTICS
// ============================================================

app.get('/api/analytics/overview', (req, res) => {
  const db = getDb();

  const totalSessions = db.prepare('SELECT COUNT(*) as count FROM analysis_sessions').get().count;
  const completedSessions = db.prepare("SELECT COUNT(*) as count FROM analysis_sessions WHERE status = 'completed'").get().count;
  const totalImages = db.prepare('SELECT COUNT(*) as count FROM visual_images').get().count;
  const totalProjects = db.prepare('SELECT COUNT(*) as count FROM projects').get().count;

  const modeBreakdown = db.prepare(`
    SELECT mode, COUNT(*) as count FROM analysis_sessions GROUP BY mode
  `).all();

  const recentSessions = db.prepare(`
    SELECT * FROM analysis_sessions ORDER BY started_at DESC LIMIT 10
  `).all();

  const avgProcessingTime = db.prepare(`
    SELECT AVG(processing_time_ms) as avg_time FROM analysis_sessions WHERE status = 'completed'
  `).get();

  const dailyActivity = db.prepare(`
    SELECT DATE(started_at) as date, COUNT(*) as count
    FROM analysis_sessions
    GROUP BY DATE(started_at)
    ORDER BY date DESC
    LIMIT 30
  `).all();

  // Hallucination score distribution
  const scoreDistribution = db.prepare(`
    SELECT 
      CASE 
        WHEN overall_visual_change <= 0.1 THEN 'minimal'
        WHEN overall_visual_change <= 0.2 THEN 'low'
        WHEN overall_visual_change <= 0.4 THEN 'moderate'
        WHEN overall_visual_change <= 0.6 THEN 'high'
        ELSE 'critical'
      END as level,
      COUNT(*) as count
    FROM visual_comparisons
    GROUP BY level
  `).all();

  const riskDistribution = db.prepare(`
    SELECT risk_level, COUNT(*) as count
    FROM reference_free_scores
    GROUP BY risk_level
  `).all();

  res.json({
    overview: {
      total_sessions: totalSessions,
      completed_sessions: completedSessions,
      total_images: totalImages,
      total_projects: totalProjects,
      avg_processing_time: Math.round(avgProcessingTime?.avg_time || 0),
    },
    mode_breakdown: modeBreakdown,
    recent_sessions: recentSessions,
    daily_activity: dailyActivity,
    score_distribution: scoreDistribution,
    risk_distribution: riskDistribution,
  });
});

app.get('/api/analytics/activity', (req, res) => {
  const db = getDb();
  const { limit } = req.query;
  const activities = db.prepare(`
    SELECT * FROM user_analytics ORDER BY created_at DESC LIMIT ?
  `).all(parseInt(limit) || 50);

  res.json(activities.map(a => ({
    ...a,
    metadata: a.metadata ? JSON.parse(a.metadata) : null,
  })));
});

// ============================================================
// NOTIFICATIONS
// ============================================================

app.get('/api/notifications', (req, res) => {
  const db = getDb();
  const notifications = db.prepare(`
    SELECT * FROM notifications ORDER BY created_at DESC LIMIT 50
  `).all();
  res.json(notifications);
});

app.put('/api/notifications/:id/read', (req, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET read = 1 WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

app.put('/api/notifications/read-all', (req, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET read = 1').run();
  res.json({ success: true });
});

// ============================================================
// HELPER
// ============================================================

function logAnalytics(userId, action, entityType, entityId, metadata = null) {
  const db = getDb();
  db.prepare(`
    INSERT INTO user_analytics (id, user_id, action, entity_type, entity_id, metadata)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(uuidv4(), userId, action, entityType, entityId,
    metadata ? JSON.stringify(metadata) : null);
}

// ============================================================
// START SERVER
// ============================================================

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`\n🔬 Visual Hallucination Analysis Server`);
  console.log(`   API:       http://localhost:${PORT}`);
  console.log(`   WebSocket: ws://localhost:${PORT}`);
  console.log(`   Uploads:   ${UPLOADS_DIR}`);
  console.log(`   Results:   ${RESULTS_DIR}\n`);
});
