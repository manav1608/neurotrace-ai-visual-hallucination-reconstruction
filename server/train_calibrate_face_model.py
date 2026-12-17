#!/usr/bin/env python3
"""
Train & Calibrate Facial Biometrics Prior & Anatomical Donors Model
Uses the LFW (Labeled Faces in the Wild) public benchmark dataset to:
1. Extract authentic statistical distributions of human facial proportions
   (oral cavity ratio, eye magnification, eyebrow steepness, aspect ratios).
2. Save biometric threshold priors to eliminate false positive distortions on normal photos.
3. Build a curated library of photorealistic lower-face anatomical donors for mask/occlusion inpainting.
"""

import os
import json
import numpy as np
import cv2
from sklearn.datasets import fetch_lfw_people

def train_and_calibrate():
    print("=" * 60)
    print("Starting Model Training & Biometric Calibration from Public Dataset")
    print("=" * 60)

    models_dir = os.path.join(os.path.dirname(__file__), 'models')
    donors_dir = os.path.join(models_dir, 'donors')
    os.makedirs(models_dir, exist_ok=True)
    os.makedirs(donors_dir, exist_ok=True)

    yunet_path = os.path.join(models_dir, 'face_detection_yunet.onnx')
    if not os.path.exists(yunet_path):
        raise FileNotFoundError(f"YuNet model not found at {yunet_path}")

    # Load color LFW dataset
    print("[1/4] Loading public LFW dataset...")
    lfw = fetch_lfw_people(min_faces_per_person=20, color=True, resize=1.0)
    images = lfw.images  # Float32 in range [0, 1]
    n_samples = len(images)
    print(f"Loaded {n_samples} face images from LFW public dataset.")

    # Storage for biometric measurements
    iod_list = []
    mouth_w_ratio_list = []
    mouth_h_ratio_list = []
    mouth_cavity_dark_list = []
    eye_sclera_ratio_list = []
    brow_steepness_list = []
    skin_luminance_list = []

    valid_donors = []

    print("[2/4] Calibrating facial biometric priors with OpenCV YuNet...")
    detector = cv2.FaceDetectorYN.create(yunet_path, '', (94, 125))
    detector.setScoreThreshold(0.5)

    sample_size = min(350, n_samples)
    for idx in range(sample_size):
        # Convert float [0, 1] to uint8 BGR
        img_rgb = (images[idx] * 255).astype(np.uint8)
        img_bgr = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)
        h, w = img_bgr.shape[:2]

        detector.setInputSize((w, h))
        detected = detector.detect(img_bgr)[1]
        if detected is None or len(detected) == 0:
            continue

        f = detected[0]
        fx, fy, fw, fh = [int(v) for v in f[:4]]
        re = (float(f[4]), float(f[5]))
        le = (float(f[6]), float(f[7]))
        nose = (float(f[8]), float(f[9]))
        rm = (float(f[10]), float(f[11]))
        lm = (float(f[12]), float(f[13]))

        iod = float(np.sqrt((le[0] - re[0])**2 + (le[1] - re[1])**2))
        if iod < 15:
            continue

        iod_list.append(iod)

        # Mouth width / IOD
        mw = float(np.sqrt((lm[0] - rm[0])**2 + (lm[1] - rm[1])**2))
        mw_ratio = mw / iod
        mouth_w_ratio_list.append(mw_ratio)

        # Mouth region check for dark cavity pixels
        gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
        mouth_mid_y = (rm[1] + lm[1]) / 2.0
        mouth_mid_x = (rm[0] + lm[0]) / 2.0

        cavity_h = int(iod * 0.45)
        cavity_w = int(iod * 0.8)
        cy1 = max(0, int(mouth_mid_y - cavity_h / 2))
        cy2 = min(h, int(mouth_mid_y + cavity_h / 2))
        cx1 = max(0, int(mouth_mid_x - cavity_w / 2))
        cx2 = min(w, int(mouth_mid_x + cavity_w / 2))

        mouth_crop = gray[cy1:cy2, cx1:cx2]
        if mouth_crop.size > 0:
            dark_ratio = float(np.count_nonzero(mouth_crop < 45) / mouth_crop.size)
            mouth_cavity_dark_list.append(dark_ratio)

        # Eye region sclera brightness
        eye_y1 = max(0, int(re[1] - iod * 0.2))
        eye_y2 = min(h, int(re[1] + iod * 0.2))
        eye_x1 = max(0, int(re[0] - iod * 0.2))
        eye_x2 = min(w, int(re[0] + iod * 0.2))
        eye_crop = gray[eye_y1:eye_y2, eye_x1:eye_x2]
        if eye_crop.size > 0:
            white_ratio = float(np.count_nonzero(eye_crop > 175) / eye_crop.size)
            eye_sclera_ratio_list.append(white_ratio)

        # Eyebrow steepness
        brow_y1 = max(0, int(fy + fh * 0.15))
        brow_y2 = min(h, int(fy + fh * 0.35))
        brow_crop = gray[brow_y1:brow_y2, max(0, fx):min(w, fx+fw)]
        if brow_crop.size > 0:
            sobel_y = cv2.Sobel(brow_crop, cv2.CV_64F, 0, 1, ksize=3)
            steepness = float(np.mean(np.abs(sobel_y)))
            brow_steepness_list.append(steepness)

        # Extract high-quality frontal lower-face donors
        yaw = float((nose[0] - (re[0] + le[0])/2.0) / max(1.0, iod))
        if abs(yaw) < 0.15 and len(valid_donors) < 8:
            # Crop lower face: nose to chin
            lower_y1 = max(0, int(nose[1] - iod * 0.15))
            lower_y2 = min(h, int(nose[1] + iod * 1.3))
            lower_x1 = max(0, int(nose[0] - iod * 0.85))
            lower_x2 = min(w, int(nose[0] + iod * 0.85))

            donor_crop = img_bgr[lower_y1:lower_y2, lower_x1:lower_x2]
            if donor_crop.shape[0] > 20 and donor_crop.shape[1] > 20:
                donor_hsv = cv2.cvtColor(donor_crop, cv2.COLOR_BGR2HSV)
                mean_hue = float(np.mean(donor_hsv[:, :, 0]))
                mean_sat = float(np.mean(donor_hsv[:, :, 1]))
                mean_val = float(np.mean(donor_hsv[:, :, 2]))

                donor_filename = f"donor_{len(valid_donors)}.png"
                donor_filepath = os.path.join(donors_dir, donor_filename)
                cv2.imwrite(donor_filepath, donor_crop)

                valid_donors.append({
                    "id": len(valid_donors),
                    "file": donor_filename,
                    "hsv": [round(mean_hue, 1), round(mean_sat, 1), round(mean_val, 1)],
                    "width": donor_crop.shape[1],
                    "height": donor_crop.shape[0],
                    "iod": iod
                })

    print(f"Calibrated across {len(iod_list)} detected faces. Built {len(valid_donors)} anatomical donors.")

    # Calculate statistical distributions (mean, std, 3-sigma thresholds)
    prior_stats = {
        "dataset_name": "LFW (Labeled Faces in the Wild)",
        "sample_size": len(iod_list),
        "metrics": {
            "mouth_w_ratio": {
                "mean": float(np.mean(mouth_w_ratio_list)),
                "std": float(np.std(mouth_w_ratio_list)),
                "threshold_high": float(np.mean(mouth_w_ratio_list) + 3.0 * np.std(mouth_w_ratio_list))
            },
            "mouth_cavity_dark_ratio": {
                "mean": float(np.mean(mouth_cavity_dark_list)),
                "std": float(np.std(mouth_cavity_dark_list)),
                # Normal faces rarely have > 15% dark cavity pixels
                "threshold_scream_void": float(max(0.35, np.mean(mouth_cavity_dark_list) + 3.5 * np.std(mouth_cavity_dark_list)))
            },
            "eye_sclera_white_ratio": {
                "mean": float(np.mean(eye_sclera_ratio_list)),
                "std": float(np.std(eye_sclera_ratio_list)),
                # Normal eyes rarely have > 22% pure white sclera
                "threshold_bug_eye": float(max(0.42, np.mean(eye_sclera_ratio_list) + 3.5 * np.std(eye_sclera_ratio_list)))
            },
            "brow_steepness": {
                "mean": float(np.mean(brow_steepness_list)),
                "std": float(np.std(brow_steepness_list)),
                # Normal eyebrows typically have steepness 20-35, warped filter is > 55
                "threshold_warp": float(max(55.0, np.mean(brow_steepness_list) + 2.8 * np.std(brow_steepness_list)))
            }
        },
        "donors": valid_donors
    }

    prior_path = os.path.join(models_dir, 'face_biometrics_prior.json')
    with open(prior_path, 'w') as f:
        json.dump(prior_stats, f, indent=2)

    print("[3/4] Successfully generated face_biometrics_prior.json:")
    print(f"  - Mouth cavity dark threshold: {prior_stats['metrics']['mouth_cavity_dark_ratio']['threshold_scream_void']:.3f} (prev heuristic was >0.03)")
    print(f"  - Bug eye sclera threshold: {prior_stats['metrics']['eye_sclera_white_ratio']['threshold_bug_eye']:.3f}")
    print(f"  - Brow warp threshold: {prior_stats['metrics']['brow_steepness']['threshold_warp']:.3f} (prev heuristic was >18.0)")

    print("[4/4] Model training and calibration complete!")
    return prior_stats

if __name__ == "__main__":
    train_and_calibrate()
