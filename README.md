# NeuroTrace AI

NeuroTrace AI is an experimental full-stack research prototype for exploring visual differences and possible artifacts in AI-generated images. It combines a React dashboard with a Node.js API and Python/OpenCV analysis scripts.

The project is intended for local experimentation and research, not validated forensic, biometric, or production use. Analysis scores and reconstructed images are estimates and may be inaccurate. In particular, face de-occlusion and filter-removal outputs are synthetic edits; they cannot recover or verify a person's true appearance or identity.

## What it includes

- **Reference comparison:** Compare an original image with a generated or edited image and inspect visual changes and image metrics.
- **Reference-free analysis:** Explore heuristic and model-assisted indicators of possible visual artifacts in a single image.
- **Reconstruction experiments:** Compare an input image with an experimental reconstruction and inspect reported quality metrics.
- **Face-editing experiments:** Explore face detection, occlusion handling, and filter-editing workflows. Outputs can fabricate details and must not be treated as evidence.
- **Research dashboard:** Organize projects and sessions, review analysis history, and receive live updates through Socket.IO.

These features are research prototypes. Their labels and scores do not imply scientific validation or reliable detection.

## Technology

| Component | Technologies |
| --- | --- |
| Frontend | React, Vite, React Router, Recharts, Lucide |
| API and real-time updates | Node.js, Express, Socket.IO |
| Image processing | Sharp, OpenCV, NumPy |
| Analysis models | Ultralytics YOLO models and OpenCV YuNet (optional model files) |
| Local persistence | SQLite via `better-sqlite3` |

## Requirements

- Node.js 22 recommended, with npm
- Python 3 and pip
- A C++ build toolchain may be needed on your platform to install native packages such as `better-sqlite3` and `sharp`

The Python analysis scripts use NumPy, OpenCV, and Ultralytics. Install them in the Python environment that is available as `python` on your `PATH`:

```bash
python -m pip install numpy opencv-python ultralytics
```

Model weights are not committed. Ultralytics may download its model files when first used. The YuNet model file is also not included; face analysis may use its fallback detector when that optional file is absent. Check each model's license and terms before downloading or using it.

## Run locally

Install the frontend and backend dependencies from the repository root:

```bash
npm install
npm --prefix server install
```

Start the API in one terminal:

```bash
npm run server
```

Start the frontend in another terminal:

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies API, image, and WebSocket requests to the backend at `http://localhost:3001`.

The backend creates its SQLite database and working upload/result directories locally as needed. User-provided images and generated outputs should be treated as sensitive.

## Build and lint

```bash
npm run build
npm run lint
```

## Repository contents and privacy

The repository includes non-person demo images for the comparison and reference-free analysis flows. Identifiable face photos, generated results, uploaded images, local SQLite databases, and model weights are excluded. To try the face-editing flow, use images you have permission to process and provide locally.

Do not commit personal images, private data, model weights, database files, or generated output. Do not upload an image unless you have the right to use it and the subject's required consent.

## Safety and limitations

- This application is a local research prototype, not a production service.
- The backend currently has no real authentication and uses permissive CORS. Do not expose it to the public internet or use it with sensitive images.
- Anomaly indicators and comparison metrics can produce false positives and false negatives. They are not proof that an image is authentic, manipulated, or AI-generated.
- Reconstructed or de-filtered faces are generated edits, not recovered ground truth. Do not use them to identify, verify, accuse, or make decisions about a person.

## License

No license is currently provided. Unless a license is added, the source remains under its default copyright; public visibility alone does not grant permission to reuse it.
