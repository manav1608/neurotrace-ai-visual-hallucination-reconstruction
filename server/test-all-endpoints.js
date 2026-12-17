const fs = require('fs');
const path = require('path');

async function testAll() {
  console.log('🧪 Starting End-to-End Visual Hallucination Analysis Test...');

  const samplesDir = path.join(__dirname, '..', 'public', 'samples');
  const origPath = path.join(samplesDir, 'reference_original.png');
  const genPath = path.join(samplesDir, 'reference_generated.png');
  const freeAnomalyPath = path.join(samplesDir, 'reference_free_anomaly.png');

  if (!fs.existsSync(origPath) || !fs.existsSync(genPath) || !fs.existsSync(freeAnomalyPath)) {
    throw new Error('Sample images not found in public/samples/');
  }

  // 1. Test Mode A: Reference-based comparison
  console.log('\n--- 1. Testing Mode A: Reference-Based Comparison ---');
  const formDataA = new FormData();
  formDataA.append('original_image', new Blob([fs.readFileSync(origPath)], { type: 'image/png' }), 'orig.png');
  formDataA.append('generated_image', new Blob([fs.readFileSync(genPath)], { type: 'image/png' }), 'gen.png');
  formDataA.append('prompt', 'Scenic alpine cabin with vibrant mountain landscape');

  const resA = await fetch('http://localhost:3001/api/visual/compare', {
    method: 'POST',
    body: formDataA
  });
  if (!resA.ok) throw new Error(`Mode A failed: ${resA.status} ${await resA.text()}`);
  const resultA = await resA.json();
  console.log('✅ Mode A Result:', {
    session_id: resultA.session_id,
    visual_change: resultA.hallucination_score?.visual_change,
    visual_consistency: resultA.hallucination_score?.visual_consistency,
    severity: resultA.hallucination_score?.severity,
    ssim: resultA.pixel_analysis?.ssim,
    psnr: resultA.pixel_analysis?.psnr,
    heatmap_url: resultA.heatmap_url,
    changes_count: resultA.change_details?.length
  });

  // 2. Test Mode B: Reference-Free Anomaly Detection
  console.log('\n--- 2. Testing Mode B: Reference-Free Detection (Generated image alone) ---');
  const formDataB = new FormData();
  formDataB.append('generated_image', new Blob([fs.readFileSync(freeAnomalyPath)], { type: 'image/png' }), 'anomaly.png');

  const resB = await fetch('http://localhost:3001/api/visual/analyze', {
    method: 'POST',
    body: formDataB
  });
  if (!resB.ok) throw new Error(`Mode B failed: ${resB.status} ${await resB.text()}`);
  const resultB = await resB.json();
  console.log('✅ Mode B Result:', {
    session_id: resultB.session_id,
    hallucination_risk: resultB.hallucination_risk,
    risk_level: resultB.risk_level,
    anomaly_scores: resultB.anomaly_scores,
    suspicious_regions_count: resultB.suspicious_regions?.length
  });

  // 3. Test Feature 2: Inversion and Reconstruction
  console.log('\n--- 3. Testing Feature 2: Latent Inversion & Image Reconstruction ---');
  const formDataRec = new FormData();
  formDataRec.append('generated_image', new Blob([fs.readFileSync(genPath)], { type: 'image/png' }), 'gen.png');
  formDataRec.append('model', 'DDIM-Inversion-v2');

  const resRec = await fetch('http://localhost:3001/api/visual/reconstruct', {
    method: 'POST',
    body: formDataRec
  });
  if (!resRec.ok) throw new Error(`Feature 2 failed: ${resRec.status} ${await resRec.text()}`);
  const resultRec = await resRec.json();
  console.log('✅ Feature 2 Result:', {
    session_id: resultRec.session_id,
    reconstruction_mode: resultRec.reconstruction_mode,
    reconstruction_quality: resultRec.reconstruction_metrics?.reconstruction_quality,
    ssim: resultRec.reconstruction_metrics?.ssim,
    psnr: resultRec.reconstruction_metrics?.psnr,
    semantic_recoverability: resultRec.reconstruction_metrics?.semantic_similarity,
    reconstructed_url: resultRec.reconstructed_image?.url
  });

  // 4. Test Face Reveal & De-filtering across all 4 sample cases
  console.log('\n--- 4. Testing Face Reveal & De-filtering across all 4 sample types ---');
  const faceSamples = [
    { file: 'masked_cctv_sample.jpg', label: 'Sample 1: Masked CCTV Surveillance' },
    { file: 'filtered_warp_sample.jpg', label: 'Sample 2: Exaggerated Warp Filter' },
    { file: 'shocked_warp_sample.webp', label: 'Sample 3: Shocked O-Mouth / Bug Eyes' },
    { file: 'snap_warp_sample.webp', label: 'Sample 4: Snapchat Big Mouth & Bug Eyes' }
  ];

  for (const s of faceSamples) {
    const sPath = path.join(samplesDir, s.file);
    if (fs.existsSync(sPath)) {
      const mime = s.file.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
      const formDataReveal = new FormData();
      formDataReveal.append('image', new Blob([fs.readFileSync(sPath)], { type: mime }), s.file);
      formDataReveal.append('mode', 'auto');

      const resReveal = await fetch('http://localhost:3001/api/visual/face-reveal', {
        method: 'POST',
        body: formDataReveal
      });
      if (!resReveal.ok) throw new Error(`Face Reveal failed for ${s.label}: ${resReveal.status} ${await resReveal.text()}`);
      const resultReveal = await resReveal.json();
      console.log(`✅ [${s.label}] Result:`, {
        session_id: resultReveal.session_id,
        reveal_quality: resultReveal.reveal_metrics?.reveal_quality,
        face_reveal_score: resultReveal.reveal_metrics?.face_reveal_score,
        ssim: resultReveal.reveal_metrics?.ssim,
        psnr: resultReveal.reveal_metrics?.psnr,
        revealed_url: resultReveal.revealed_image?.url,
        occlusions: resultReveal.occlusions?.length,
        filters: resultReveal.filters?.length
      });
    }
  }

  if (!faceSamples.some((sample) => fs.existsSync(path.join(samplesDir, sample.file)))) {
    console.log('Face Reveal samples are not included; provide authorized images locally to test this endpoint.');
  }

  // 5. Test Analytics & Sessions Overview
  console.log('\n--- 5. Testing Analytics & Audit Logs ---');
  const resAnalytics = await fetch('http://localhost:3001/api/analytics/overview');
  const analyticsData = await resAnalytics.json();
  console.log('✅ Analytics Overview:', analyticsData.overview);

  console.log('\n🎉 Core visual analysis, reconstruction, and analytics tests completed.');
}

testAll().catch(err => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
