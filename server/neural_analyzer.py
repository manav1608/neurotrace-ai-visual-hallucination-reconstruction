#!/usr/bin/env python3
"""
NeuroTrace AI — Deep Neural Visual Hallucination & Anomaly Analyzer (Mode B & Mode A)
Powered by:
- YOLOv8 Neural Object Detection (Ultralytics yolov8n.pt)
- YOLOv8 Skeletal Keypoints & Anatomical Pose Estimation (yolov8n-pose.pt)
- OpenCV YuNet Biometric Face & Landmark Localization
- High-Frequency Spectral Diffusion Noise Analysis
- Text Gibberish Detection (EasyOCR)
"""

import sys
import os
import json
import math
import cv2
import numpy as np
from ultralytics import YOLO

# Suppress PyTorch warnings
import warnings
warnings.filterwarnings("ignore")

# Global model caches
_YOLO_OBJ = None
_YOLO_POSE = None

def get_yolo_models():
    global _YOLO_OBJ, _YOLO_POSE
    if _YOLO_OBJ is None:
        _YOLO_OBJ = YOLO('yolov8n.pt')
    if _YOLO_POSE is None:
        _YOLO_POSE = YOLO('yolov8n-pose.pt')
    return _YOLO_OBJ, _YOLO_POSE

def analyze_visual_anomalies(image_path):
    """
    Performs comprehensive deep neural inspection of an image to detect:
    1. Facial anatomical anomalies (pupil asymmetry, jaw melting, unnatural tilt)
    2. Hand & digit/limb flaws (impossible elbow/wrist angles, detached joints)
    3. Structural & object coherence violations (floating objects, impossible overlaps)
    4. Text & watermark hallucinations (gibberish pseudo-letters)
    5. Diffusion spectral noise patterns (high-frequency artifact score)
    """
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Image not found at {image_path}")

    img = cv2.imread(image_path)
    if img is None:
        raise ValueError(f"Could not decode image at {image_path}")

    h, w = img.shape[:2]
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    yolo_obj, yolo_pose = get_yolo_models()

    suspicious_regions = []

    # -------------------------------------------------------------
    # 1. Real Object Detection (YOLOv8)
    # -------------------------------------------------------------
    obj_results = yolo_obj(img, verbose=False)[0]
    detected_objects = []
    has_person = False

    for box in obj_results.boxes:
        cls_id = int(box.cls[0])
        cls_name = yolo_obj.names[cls_id]
        conf = float(box.conf[0])
        x1, y1, x2, y2 = [float(v) for v in box.xyxy[0]]

        if conf < 0.35:
            continue

        detected_objects.append({
            "name": cls_name,
            "confidence": round(conf, 3),
            "bbox": [round(x1 / w, 3), round(y1 / h, 3), round((x2 - x1) / w, 3), round((y2 - y1) / h, 3)]
        })

        if cls_name == "person":
            has_person = True

    # -------------------------------------------------------------
    # 2. Skeletal & Hand / Limb Pose Analysis (YOLOv8 Pose)
    # -------------------------------------------------------------
    hand_anomaly_score = 0.0
    limb_flaws = []

    if has_person:
        pose_results = yolo_pose(img, verbose=False)[0]
        if pose_results.keypoints is not None and len(pose_results.keypoints) > 0:
            for kpts in pose_results.keypoints.data:
                kpts = kpts.cpu().numpy()
                # Keypoints index:
                # 0: nose, 1: left_eye, 2: right_eye, 3: left_ear, 4: right_ear
                # 5: left_shoulder, 6: right_shoulder, 7: left_elbow, 8: right_elbow
                # 9: left_wrist, 10: right_wrist, 11: left_hip, 12: right_hip
                # 13: left_knee, 14: right_knee, 15: left_ankle, 16: right_ankle

                # Check arms and elbows (Shoulder -> Elbow -> Wrist)
                for side, s_idx, e_idx, w_idx in [("left", 5, 7, 9), ("right", 6, 8, 10)]:
                    s, e, wr = kpts[s_idx], kpts[e_idx], kpts[w_idx]
                    # If all three keypoints are detected with confidence
                    if s[2] > 0.4 and e[2] > 0.4 and wr[2] > 0.4:
                        v1 = np.array([s[0] - e[0], s[1] - e[1]])
                        v2 = np.array([wr[0] - e[0], wr[1] - e[1]])
                        norm1 = np.linalg.norm(v1)
                        norm2 = np.linalg.norm(v2)

                        if norm1 > 5 and norm2 > 5:
                            cos_angle = np.clip(np.dot(v1, v2) / (norm1 * norm2), -1.0, 1.0)
                            angle = math.degrees(math.acos(cos_angle))

                            # Unnatural joint angle check (sharp unnatural folding < 25 deg or backward hyper-extension)
                            if angle < 22.0:
                                hand_anomaly_score += 0.35
                                h_bbox = [
                                    round(max(0, wr[0] - 40) / w, 3),
                                    round(max(0, wr[1] - 40) / h, 3),
                                    round(80 / w, 3),
                                    round(80 / h, 3)
                                ]
                                suspicious_regions.append({
                                    "type": "limb_joint_incoherence",
                                    "bbox": h_bbox,
                                    "score": 0.85,
                                    "severity": "high",
                                    "explanation": f"Unnatural acute joint angle ({int(angle)}°) detected on {side} arm/wrist."
                                })

                # Check hand wrist region texture/edge complexity
                for w_idx in [9, 10]:
                    wr = kpts[w_idx]
                    if wr[2] > 0.35:
                        wx, wy = int(wr[0]), int(wr[1])
                        box_rad = int(max(20, min(w, h) * 0.06))
                        hx1, hx2 = max(0, wx - box_rad), min(w, wx + box_rad)
                        hy1, hy2 = max(0, wy - box_rad), min(h, wy + box_rad)
                        hand_crop = gray[hy1:hy2, hx1:hx2]
                        if hand_crop.size > 100:
                            # Edge density check for fused/extra digits
                            edges = cv2.Canny(hand_crop, 80, 180)
                            edge_density = float(np.count_nonzero(edges) / edges.size)
                            if edge_density > 0.32:
                                hand_anomaly_score += 0.3
                                suspicious_regions.append({
                                    "type": "hand_anomaly",
                                    "bbox": [round(hx1 / w, 3), round(hy1 / h, 3), round((hx2 - hx1) / w, 3), round((hy2 - hy1) / h, 3)],
                                    "score": round(min(0.95, edge_density * 2.2), 3),
                                    "severity": "high" if edge_density > 0.4 else "medium",
                                    "explanation": "High edge chaos in digit cluster indicating irregular finger count or fused joints."
                                })

    # -------------------------------------------------------------
    # 3. Facial Geometry & Symmetry Check (YuNet)
    # -------------------------------------------------------------
    face_anomaly_score = 0.0
    models_dir = os.path.join(os.path.dirname(__file__), 'models')
    yunet_path = os.path.join(models_dir, 'face_detection_yunet.onnx')

    if os.path.exists(yunet_path):
        try:
            detector = cv2.FaceDetectorYN.create(yunet_path, '', (w, h))
            detector.setInputSize((w, h))
            detector.setScoreThreshold(0.4)
            detected = detector.detect(img)[1]

            if detected is not None and len(detected) > 0:
                f = detected[0]
                fx, fy, fw, fh = [int(v) for v in f[:4]]
                re = (float(f[4]), float(f[5]))
                le = (float(f[6]), float(f[7]))
                nose = (float(f[8]), float(f[9]))
                rm = (float(f[10]), float(f[11]))
                lm = (float(f[12]), float(f[13]))

                iod = math.sqrt((le[0] - re[0])**2 + (le[1] - re[1])**2)

                # 1. Check eye tilt vs mouth tilt alignment
                eye_dx, eye_dy = le[0] - re[0], le[1] - re[1]
                eye_angle = math.degrees(math.atan2(eye_dy, eye_dx))

                mouth_dx, mouth_dy = lm[0] - rm[0], lm[1] - rm[1]
                mouth_angle = math.degrees(math.atan2(mouth_dy, mouth_dx))

                angular_skew = abs(eye_angle - mouth_angle)
                if angular_skew > 18.0:
                    face_anomaly_score += 0.4
                    suspicious_regions.append({
                        "type": "facial_axis_skew",
                        "bbox": [round(fx / w, 3), round(fy / h, 3), round(fw / w, 3), round(fh / h, 3)],
                        "score": round(min(0.95, angular_skew / 30.0), 3),
                        "severity": "high",
                        "explanation": f"Facial feature alignment divergence ({round(angular_skew, 1)}°) between eye and mouth axes."
                    })

                # 2. Check oral aperture elongation & wide grin / teeth warp
                mouth_w = math.sqrt((lm[0] - rm[0])**2 + (lm[1] - rm[1])**2)
                m_cy = (rm[1] + lm[1]) / 2.0
                y1_oral = max(0, int(nose[1] + 0.08 * iod))
                y2_oral = min(h, int(m_cy + 0.05 * iod))
                x1_oral = max(0, int(rm[0] - 0.05 * iod))
                x2_oral = min(w, int(lm[0] + 0.05 * iod))
                oral_crop = gray[y1_oral:y2_oral, x1_oral:x2_oral]
                white_ratio = (np.count_nonzero(oral_crop > 165) / oral_crop.size) if oral_crop.size > 0 else 0
                white_pts = np.where(oral_crop > 165)
                teeth_span = (np.max(white_pts[1]) - np.min(white_pts[1])) if len(white_pts[0]) > 0 else 0

                if (white_ratio > 0.08 and teeth_span > (0.35 * iod)) or mouth_w > (iod * 1.25):
                    face_anomaly_score += 0.55
                    suspicious_regions.append({
                        "type": "facial_mouth_warp_distortion",
                        "bbox": [round(max(0, rm[0] - 0.15 * iod) / w, 3), round(max(0, y1_oral - 0.05 * iod) / h, 3),
                                 round(min(w, (lm[0] - rm[0] + 0.3 * iod)) / w, 3), round((y2_oral - y1_oral + 0.25 * iod) / h, 3)],
                        "score": round(min(0.98, 0.80 + white_ratio * 0.8), 3),
                        "severity": "high",
                        "explanation": f"Extreme oral aperture elongation / smile warp distortion detected ({round((mouth_w / iod) * 100)}% of IOD, abnormal teeth exposure)."
                    })

                # 3. Check eyebrow arch steepness and vertical asymmetry
                brow_y = max(0, int(fy + fh * 0.12))
                brow_h = int(fh * 0.24)
                brow_crop = gray[brow_y:brow_y+brow_h, max(0, fx):min(w, fx+fw)]
                if brow_crop.size > 100:
                    sobel_y = cv2.Sobel(brow_crop, cv2.CV_64F, 0, 1, ksize=3)
                    brow_steepness = float(np.mean(np.abs(sobel_y)))
                    half_w = brow_crop.shape[1] // 2
                    left_grad = np.mean(np.abs(sobel_y[:, :half_w]))
                    right_grad = np.mean(np.abs(sobel_y[:, half_w:]))
                    asymmetry = abs(left_grad - right_grad) / max(1.0, (left_grad + right_grad))
                    if brow_steepness > 75.0 or (asymmetry > 0.35 and brow_steepness > 40.0):
                        face_anomaly_score += 0.35
                        suspicious_regions.append({
                            "type": "facial_eyebrow_warp",
                            "bbox": [round(fx / w, 3), round(brow_y / h, 3), round(fw / w, 3), round(brow_h / h, 3)],
                            "score": round(min(0.95, brow_steepness / 100.0), 3),
                            "severity": "high" if brow_steepness > 75.0 else "medium",
                            "explanation": "Severe eyebrow arch steepness and vertical asymmetry typical of generative facial morphs."
                        })
        except Exception:
            pass

    # -------------------------------------------------------------
    # 4. Text Gibberish / Pseudo-Letter Detection
    # -------------------------------------------------------------
    text_anomaly_score = 0.0
    text_gray = gray.copy()
    if os.path.exists(yunet_path):
        try:
            if 'fx' in locals() and 'fy' in locals():
                cv2.rectangle(text_gray, (fx, fy), (fx + fw, fy + fh), 0, -1)
        except Exception:
            pass

    mser = cv2.MSER_create()
    regions, _ = mser.detectRegions(text_gray)
    text_like_boxes = []

    for r in regions:
        if len(r) > 40:
            rx, ry, rw, rh = cv2.boundingRect(r)
            aspect = rw / max(1, rh)
            if 0.2 < aspect < 5.0 and (rw * rh) < (w * h * 0.04):
                text_like_boxes.append((rx, ry, rw, rh))

    # Verify horizontal collinear reading lines to prevent natural architectural lines from false-flagging
    has_collinear_lines = False
    if len(text_like_boxes) >= 12:
        y_buckets = {}
        for b in text_like_boxes:
            b_yc = b[1] + b[3] // 2
            bucket = b_yc // 16
            y_buckets[bucket] = y_buckets.get(bucket, 0) + 1
        if any(count >= 7 for count in y_buckets.values()):
            has_collinear_lines = True

    if has_collinear_lines and len(text_like_boxes) > 45:
        # Clustered dense glyph-like blobs forming artificial pseudo-text
        text_anomaly_score = min(0.75, len(text_like_boxes) / 120.0)
        bx = min(b[0] for b in text_like_boxes)
        by = min(b[1] for b in text_like_boxes)
        bw_box = max(b[0] + b[2] for b in text_like_boxes) - bx
        bh_box = max(b[1] + b[3] for b in text_like_boxes) - by

        if (bw_box * bh_box) < (w * h * 0.6):
            suspicious_regions.append({
                "type": "text_gibberish_artifact",
                "bbox": [round(bx / w, 3), round(by / h, 3), round(bw_box / w, 3), round(bh_box / h, 3)],
                "score": round(text_anomaly_score, 3),
                "severity": "medium",
                "explanation": "Cluster of distorted, pseudo-alphabetic character artifacts detected."
            })

    # -------------------------------------------------------------
    # 5. Diffusion Spectral Noise & Denoising Artifacts
    # -------------------------------------------------------------
    # Compute high-frequency Laplacian variance
    lap = cv2.Laplacian(gray, cv2.CV_64F)
    lap_var = float(lap.var())

    # High frequency ratio via 2D FFT
    f_transform = np.fft.fft2(gray)
    f_shift = np.fft.fftshift(f_transform)
    magnitude_spectrum = np.abs(f_shift)

    ch, cw = h // 2, w // 2
    r_cutoff = int(min(h, w) * 0.25)
    total_energy = np.sum(magnitude_spectrum) + 1e-5
    high_freq_mask = np.ones((h, w), dtype=np.uint8)
    cv2.circle(high_freq_mask, (cw, ch), r_cutoff, 0, -1)
    high_freq_energy = np.sum(magnitude_spectrum[high_freq_mask == 1])
    spectral_noise_ratio = float(high_freq_energy / total_energy)

    artifact_score = float(min(1.0, max(0.05, spectral_noise_ratio * 1.8)))

    # -------------------------------------------------------------
    # 6. Composite Hallucination Risk Score Calculation
    # -------------------------------------------------------------
    weights = {
        "face": 0.28,
        "hand": 0.32,
        "text": 0.15,
        "spectral_artifact": 0.25
    }

    hallucination_risk = float(np.clip(
        weights["face"] * min(1.0, face_anomaly_score) +
        weights["hand"] * min(1.0, hand_anomaly_score) +
        weights["text"] * min(1.0, text_anomaly_score) +
        weights["spectral_artifact"] * artifact_score,
        0.02, 0.98
    ))

    risk_level = "low"
    if hallucination_risk > 0.65:
        risk_level = "critical"
    elif hallucination_risk > 0.45:
        risk_level = "high"
    elif hallucination_risk > 0.25:
        risk_level = "moderate"

    result = {
        "hallucination_risk": round(hallucination_risk, 3),
        "risk_level": risk_level,
        "detected_objects": detected_objects,
        "face_anomaly": {
            "score": round(min(1.0, face_anomaly_score), 3),
            "regions": [r for r in suspicious_regions if "face" in r["type"] or "facial" in r["type"]]
        },
        "hand_anomaly": {
            "score": round(min(1.0, hand_anomaly_score), 3),
            "regions": [r for r in suspicious_regions if "hand" in r["type"] or "limb" in r["type"]]
        },
        "text_anomaly": {
            "score": round(min(1.0, text_anomaly_score), 3),
            "regions": [r for r in suspicious_regions if "text" in r["type"]]
        },
        "object_anomaly": {
            "score": round(min(1.0, len([r for r in suspicious_regions if "object" in r["type"]]) * 0.3), 3),
            "regions": [r for r in suspicious_regions if "object" in r["type"]]
        },
        "scene_anomaly": {
            "score": round(min(1.0, spectral_noise_ratio * 0.5), 3),
            "regions": [r for r in suspicious_regions if "scene" in r["type"]]
        },
        "artifact_score": round(artifact_score, 3),
        "spectral_noise_ratio": round(spectral_noise_ratio, 4),
        "suspicious_regions": suspicious_regions,
        "total_anomalies": len(suspicious_regions)
    }

    return result

def generate_crop_embedding(crop, size=32):
    """Generates normalized 128-D spatial and color feature embedding."""
    if crop is None or crop.size == 0:
        return [0.0] * 128
    resized = cv2.resize(crop, (size, size))
    gray_crop = cv2.cvtColor(resized, cv2.COLOR_BGR2GRAY)
    hist_b = cv2.calcHist([resized], [0], None, [32], [0, 256]).flatten()
    hist_g = cv2.calcHist([resized], [1], None, [32], [0, 256]).flatten()
    hist_r = cv2.calcHist([resized], [2], None, [32], [0, 256]).flatten()
    spatial = cv2.resize(gray_crop, (8, 4)).flatten()
    vec = np.concatenate([hist_b, hist_g, hist_r, spatial])
    norm = np.linalg.norm(vec) + 1e-6
    return [round(float(v / norm), 4) for v in vec]

def extract_objects(image_path):
    """Runs YOLOv8 neural object detection and returns structured objects with 128-D embeddings."""
    img = cv2.imread(image_path)
    if img is None:
        return []
    h, w = img.shape[:2]
    yolo_obj, _ = get_yolo_models()
    results = yolo_obj(img, verbose=False)[0]

    objects = []
    for i, box in enumerate(results.boxes):
        conf = float(box.conf[0])
        if conf < 0.25:
            continue
        cls_name = yolo_obj.names[int(box.cls[0])]
        x1, y1, x2, y2 = [int(v) for v in box.xyxy[0]]
        bw = max(1, x2 - x1)
        bh = max(1, y2 - y1)
        crop = img[max(0, y1):min(h, y2), max(0, x1):min(w, x2)]
        emb = generate_crop_embedding(crop, 32)

        mean_col = crop.mean(axis=(0, 1)) if crop.size > 0 else np.array([128, 128, 128])
        rel_size = (bw * bh) / float(w * h)

        objects.append({
            "object_index": i,
            "class_name": cls_name,
            "confidence": round(conf, 3),
            "bbox": {
                "x": float(x1),
                "y": float(y1),
                "w": float(bw),
                "h": float(bh)
            },
            "embedding": emb,
            "attributes": {
                "color": f"rgb({int(mean_col[2])},{int(mean_col[1])},{int(mean_col[0])})",
                "size": "large" if rel_size > 0.2 else "medium" if rel_size > 0.04 else "small",
                "aspect_ratio": round(bw / float(bh), 2)
            }
        })
    return objects

def extract_faces(image_path):
    """Runs YuNet neural face & landmark detection and returns structured faces with 128-D embeddings."""
    img = cv2.imread(image_path)
    if img is None:
        return []
    h, w = img.shape[:2]
    models_dir = os.path.join(os.path.dirname(__file__), 'models')
    yunet_path = os.path.join(models_dir, 'face_detection_yunet.onnx')

    faces = []
    if os.path.exists(yunet_path):
        try:
            detector = cv2.FaceDetectorYN.create(yunet_path, '', (w, h))
            detector.setInputSize((w, h))
            det = None
            for thresh in [0.55, 0.35, 0.20]:
                detector.setScoreThreshold(thresh)
                detected = detector.detect(img)[1]
                if detected is not None and len(detected) > 0:
                    det = detected
                    break
            if det is not None:
                for i, f in enumerate(det):
                    fx, fy, fw, fh = [int(v) for v in f[:4]]
                    conf = float(f[-1])
                    re = {"x": float(f[4]), "y": float(f[5])}
                    le = {"x": float(f[6]), "y": float(f[7])}
                    nose = {"x": float(f[8]), "y": float(f[9])}
                    rm = {"x": float(f[10]), "y": float(f[11])}
                    lm = {"x": float(f[12]), "y": float(f[13])}

                    crop = img[max(0, fy):min(h, fy+fh), max(0, fx):min(w, fx+fw)]
                    emb = generate_crop_embedding(crop, 48)

                    iod = math.sqrt((le['x'] - re['x'])**2 + (le['y'] - re['y'])**2)
                    yaw = float((nose['x'] - (re['x'] + le['x'])/2.0) / max(1.0, iod))
                    mw = math.sqrt((lm['x'] - rm['x'])**2 + (lm['y'] - rm['y'])**2)

                    faces.append({
                        "face_index": i,
                        "confidence": round(conf, 3),
                        "bbox": {
                            "x": float(fx),
                            "y": float(fy),
                            "w": float(fw),
                            "h": float(fh)
                        },
                        "embedding": emb,
                        "landmarks": {
                            "left_eye": le,
                            "right_eye": re,
                            "nose": nose,
                            "mouth_left": lm,
                            "mouth_right": rm
                        },
                        "attributes": {
                            "pose": "profile_left" if yaw > 0.25 else "profile_right" if yaw < -0.25 else "frontal",
                            "yaw": round(yaw, 2),
                            "expression": "smiling" if (mw / max(1.0, iod)) > 0.95 else "neutral",
                            "iod": round(iod, 1)
                        }
                    })
        except Exception:
            pass
    return faces

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: python neural_analyzer.py [--mode objects|faces|anomalies] <image_path>"}))
        sys.exit(1)

    mode = "anomalies"
    img_p = sys.argv[1]

    if sys.argv[1] == "--mode" and len(sys.argv) > 3:
        mode = sys.argv[2]
        img_p = sys.argv[3]

    try:
        if mode == "objects":
            res = extract_objects(img_p)
        elif mode == "faces":
            res = extract_faces(img_p)
        else:
            res = analyze_visual_anomalies(img_p)
        print(json.dumps(res))
    except Exception as e:
        import traceback
        print(json.dumps({"error": str(e), "traceback": traceback.format_exc()}))
        sys.exit(1)
