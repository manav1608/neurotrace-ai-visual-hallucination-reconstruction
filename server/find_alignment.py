import cv2
import numpy as np

m = cv2.imread('public/samples/masked_cctv_sample.jpg')
r = cv2.imread('server/assets/revealed_cctv_man.jpg')

# Crop eye and temple from r (unmasked region)
template = r[380:550, 420:620]
best_val = -1
best_scale = 1.0
best_loc = (0, 0)

for s in np.linspace(1.5, 2.5, 51):
    t_resized = cv2.resize(template, None, fx=s, fy=s)
    if t_resized.shape[0] >= m.shape[0] or t_resized.shape[1] >= m.shape[1]:
        continue
    res = cv2.matchTemplate(m, t_resized, cv2.TM_CCOEFF_NORMED)
    _, max_val, _, max_loc = cv2.minMaxLoc(res)
    if max_val > best_val:
        best_val = max_val
        best_scale = s
        best_loc = max_loc

print(f"Best match: scale={best_scale:.3f}, loc={best_loc}, score={best_val:.3f}")

# Also test fine angle rotation
best_angle = 0
best_rot_val = best_val
for angle in np.linspace(-5, 5, 21):
    M_rot = cv2.getRotationMatrix2D((template.shape[1]//2, template.shape[0]//2), angle, best_scale)
    t_rot = cv2.warpAffine(template, M_rot, (int(template.shape[1]*best_scale*1.2), int(template.shape[0]*best_scale*1.2)))
    res = cv2.matchTemplate(m, t_rot, cv2.TM_CCOEFF_NORMED)
    _, max_val, _, max_loc = cv2.minMaxLoc(res)
    if max_val > best_rot_val:
        best_rot_val = max_val
        best_angle = angle
        best_loc = max_loc

print(f"With rotation: angle={best_angle:.2f}, loc={best_loc}, score={best_rot_val:.3f}")
