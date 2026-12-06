import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  FolderPlus,
  ImagePlus,
  MapPin,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { CUTE_CAT_NAMES } from '../data/catBreeds';
import {
  analyzeCatPhoto,
  isOnDeviceVisionReady,
  probeCameraFrame,
  warmupOnDeviceVision,
  type LiveCameraDetection,
} from '../services/catAnalyzer';
import type {
  BadgeTone,
  CapturedCat,
  CatAnalysisResult,
  CatLibraryFolder,
} from '../types/cat';
import {
  normalizeImageFromFile,
  renderNormalizedPair,
  renderViewfinderProbeJpeg,
  type NormalizedCatImages,
} from '../utils/imageSecurity';
import { PawPrintIcon, PeekingCatArt } from './CatIllustrations';
import { MatchConfidenceExplainer } from './MatchConfidenceExplainer';

interface CameraScannerViewProps {
  libraries: CatLibraryFolder[];
  onSaveCat: (cat: CapturedCat) => Promise<void>;
  onCreateLibrary: (input: {
    name: string;
    icon: CatLibraryFolder['icon'];
    tone: BadgeTone;
  }) => Promise<CatLibraryFolder>;
  onOpenLibrary: () => void;
  onNotify: (message: string) => void;
}

const SPOT_TAGS: Array<CapturedCat['spotTag']> = ['Street', 'Cat Cafe', 'Home', 'Park', 'Travel'];

export const CameraScannerView: React.FC<CameraScannerViewProps> = ({
  libraries,
  onSaveCat,
  onCreateLibrary,
  onOpenLibrary,
  onNotify,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraHint, setCameraHint] = useState<string | null>(null);
  const [liveDetection, setLiveDetection] = useState<LiveCameraDetection | null>(null);
  const [lowLightWarning, setLowLightWarning] = useState(false);

  const [capturedImages, setCapturedImages] = useState<NormalizedCatImages | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [progressStage, setProgressStage] = useState('Preparing cat scanner…');
  const [progressPercent, setProgressPercent] = useState(12);
  const [analysisResult, setAnalysisResult] = useState<CatAnalysisResult | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Save form state
  const [nickname, setNickname] = useState('');
  const [spotTag, setSpotTag] = useState<CapturedCat['spotTag']>('Street');
  const [locationLabel, setLocationLabel] = useState('');
  const [selectedLibraryId, setSelectedLibraryId] = useState<string>('all');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedSuccessfully, setSavedSuccessfully] = useState(false);

  // Quick inline new library creator
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setLiveDetection(null);
    setLowLightWarning(false);
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user' = facingMode) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraHint('Camera access needs HTTPS or localhost, or you can pick any cat photo below!');
        return;
      }

      setCameraStarting(true);
      setCameraHint(null);
      stopCamera();

      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 1600 },
          },
        });
        streamRef.current = mediaStream;
        setCameraActive(true);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          await videoRef.current.play().catch(() => undefined);
        }
      } catch {
        setCameraHint('Camera permission was declined or unavailable. Tap "Choose Photo" to scan any cat picture!');
      } finally {
        setCameraStarting(false);
      }
    },
    [facingMode, stopCamera],
  );

  // Attach stream whenever video element mounts while cameraActive is true
  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => undefined);
    }
  }, [cameraActive]);

  // Warm up on-device vision worker gently in background & clean up camera on unmount
  useEffect(() => {
    warmupOnDeviceVision();
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Live viewfinder cat detection & lighting check while camera is open
  useEffect(() => {
    if (!cameraActive || capturedImages || analyzing) return;

    let cancelled = false;
    let timerId: number | null = null;

    const runLiveCheck = async () => {
      if (cancelled) return;
      const video = videoRef.current;
      if (video && video.readyState >= 2 && video.videoWidth > 0) {
        const sample = renderViewfinderProbeJpeg(video, 288);
        if (sample) {
          const isLowLight = sample.meanLuminance < 42;
          if (!cancelled) setLowLightWarning(isLowLight);

          if (isOnDeviceVisionReady()) {
            const probe = await probeCameraFrame(sample.dataUrl);
            if (!cancelled && probe) {
              setLiveDetection(probe);
            }
          }
        }
      }
      if (!cancelled) {
        timerId = window.setTimeout(runLiveCheck, 750);
      }
    };

    timerId = window.setTimeout(runLiveCheck, 450);
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [cameraActive, capturedImages, analyzing]);

  const runCatAnalysis = useCallback(
    async (images: NormalizedCatImages) => {
      setCapturedImages(images);
      setAnalyzing(true);
      setAnalysisResult(null);
      setAnalysisError(null);
      setSavedSuccessfully(false);
      setProgressStage('Examining whiskers, ears & coat pattern…');
      setProgressPercent(18);

      try {
        const result = await analyzeCatPhoto(images.photoDataUrl, (stage, pct) => {
          setProgressStage(stage);
          setProgressPercent(pct);
        });
        setAnalysisResult(result);

        if (result.isCat && result.primaryMatch) {
          const randomName = CUTE_CAT_NAMES[Math.floor(Math.random() * CUTE_CAT_NAMES.length)];
          setNickname(randomName);
          if (libraries.length > 0 && selectedLibraryId === 'all') {
            setSelectedLibraryId(libraries[0].id);
          }
        }
      } catch (err) {
        setAnalysisError(
          err instanceof Error
            ? err.message
            : 'Could not analyze this photo right now. Please try again!',
        );
      } finally {
        setAnalyzing(false);
      }
    },
    [libraries, selectedLibraryId],
  );

  const handleCaptureFrame = async () => {
    if (!videoRef.current) return;
    try {
      const normalized = renderNormalizedPair(videoRef.current, {
        viewportWidth: videoRef.current.clientWidth || undefined,
        viewportHeight: videoRef.current.clientHeight || undefined,
      });
      stopCamera();
      await runCatAnalysis(normalized);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Wait a moment for the camera to focus.');
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      stopCamera();
      const normalized = await normalizeImageFromFile(file);
      await runCatAnalysis(normalized);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Please choose a valid JPEG, PNG, or WebP photo.');
    }
  };

  const handleFlipCamera = async () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    await startCamera(nextMode);
  };

  const handleResetScan = () => {
    setCapturedImages(null);
    setAnalysisResult(null);
    setAnalysisError(null);
    setSavedSuccessfully(false);
    setNotes('');
    startCamera(facingMode);
  };

  const handleCycleCuteName = () => {
    const candidates = CUTE_CAT_NAMES.filter((n) => n !== nickname);
    const pick = candidates[Math.floor(Math.random() * candidates.length)] || 'Mochi';
    setNickname(pick);
  };

  const handleQuickCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    try {
      const created = await onCreateLibrary({
        name: newFolderName,
        icon: 'paw',
        tone: 'peach',
      });
      setSelectedLibraryId(created.id);
      setNewFolderName('');
      setCreatingFolder(false);
      onNotify(`Created library "${created.name}"!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not create library.');
    }
  };

  const handleSaveCapturedCat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!capturedImages || !analysisResult?.isCat || !analysisResult.primaryMatch) return;

    setSaving(true);
    try {
      const newCat: CapturedCat = {
        id: `cat-${crypto.randomUUID()}`,
        nickname: nickname.trim() || analysisResult.primaryMatch.name,
        photoDataUrl: capturedImages.photoDataUrl,
        thumbnailDataUrl: capturedImages.thumbnailDataUrl,
        libraryId: selectedLibraryId,
        locationLabel: locationLabel.trim(),
        spotTag,
        notes: notes.trim(),
        isFavorite: false,
        capturedAt: new Date().toISOString(),
        analysis: {
          engine: analysisResult.engine,
          primaryMatch: analysisResult.primaryMatch,
          alternatives: analysisResult.alternatives,
          coatPattern: analysisResult.coatPattern,
          coatColor: analysisResult.coatColor,
          eyeColor: analysisResult.eyeColor,
          summaryNote: analysisResult.summaryNote,
        },
      };
      await onSaveCat(newCat);
      setSavedSuccessfully(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save cat.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="scanner-screen" aria-label="Cat Camera Scanner">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only-input"
        onChange={handleFileChange}
      />

      {/* VIEW 1: IDLE OR LIVE CAMERA */}
      {!capturedImages && (
        <div className="camera-stage-card">
          {cameraActive ? (
            <div className="live-viewfinder-wrap">
              <div className="viewfinder-topbar">
                <span className="viewfinder-pill">
                  <span
                    className={`live-dot ${
                      lowLightWarning
                        ? 'dot-warn'
                        : liveDetection?.isCat
                          ? 'dot-locked'
                          : ''
                    }`}
                  />
                  <span className="viewfinder-pill-text">
                    {lowLightWarning
                      ? 'Low light — move to brighter spot'
                      : liveDetection?.isCat && liveDetection.breedName
                        ? `Kitty spotted · ${liveDetection.breedName} (${liveDetection.matchConfidence}%)`
                        : liveDetection?.isCat
                          ? 'Kitty in frame — tap paw to scan'
                          : 'Center the kitty in frame'}
                  </span>
                </span>
                <button
                  type="button"
                  className="icon-glass-btn"
                  onClick={handleFlipCamera}
                  aria-label="Flip camera"
                  title="Flip camera"
                >
                  <RefreshCw size={18} />
                </button>
              </div>

              <video
                ref={videoRef}
                className="live-video"
                autoPlay
                playsInline
                muted
              />

              {/* Subtle minimalist cat-ear corner guides */}
              <div className="reticle-overlay" aria-hidden="true">
                <div
                  className={`reticle-box ${liveDetection?.isCat ? 'reticle-locked' : ''}`}
                />
              </div>

              <div className="shutter-dock">
                <button
                  type="button"
                  className="dock-secondary-btn"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Choose cat photo from device"
                >
                  <ImagePlus size={20} />
                </button>

                <button
                  type="button"
                  className="paw-shutter-btn"
                  onClick={handleCaptureFrame}
                  aria-label="Capture cat photo"
                >
                  <span className="paw-shutter-inner">
                    <PawPrintIcon size={30} />
                  </span>
                </button>

                <button
                  type="button"
                  className="dock-secondary-btn"
                  onClick={stopCamera}
                  aria-label="Close camera"
                >
                  <X size={20} />
                </button>
              </div>
            </div>
          ) : (
            <div className="camera-welcome">
              <div className="welcome-art">
                <PeekingCatArt />
              </div>
              <h1 className="welcome-title">Spot a cat anywhere</h1>
              <p className="welcome-subtitle">
                Open your camera or pick a photo to identify the cat’s breed &amp; coat type in seconds.
              </p>

              {cameraHint && <p className="gentle-notice">{cameraHint}</p>}

              <div className="welcome-actions">
                <button
                  type="button"
                  className="primary-pill-btn"
                  onClick={() => startCamera(facingMode)}
                  disabled={cameraStarting}
                >
                  <Camera size={20} />
                  <span>{cameraStarting ? 'Opening Camera…' : 'Start Camera'}</span>
                </button>

                <button
                  type="button"
                  className="secondary-pill-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus size={19} />
                  <span>Choose Photo</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: CAPTURED PHOTO + AI ANALYSIS + SAVE FLOW */}
      {capturedImages && (
        <div className="analysis-flow">
          <div className="captured-polaroid">
            <div className="captured-photo-frame">
              <img
                src={capturedImages.photoDataUrl}
                alt="Captured cat preview"
                className="captured-photo-img"
              />
              {analyzing && <div className="scan-beam-overlay" aria-hidden="true" />}
            </div>

            {analyzing && (
              <div className="analyzing-status" role="status" aria-live="polite">
                <div className="analyzing-header">
                  <Sparkles size={18} className="sparkle-spin" />
                  <span>{progressStage}</span>
                </div>
                <progress className="cat-progress" value={progressPercent} max={100} />
              </div>
            )}
          </div>

          {analysisError && !analyzing && (
            <div className="result-card gentle-error-card" role="alert">
              <h2 className="result-heading">Couldn’t finish analyzing</h2>
              <p className="result-desc">{analysisError}</p>
              <div className="inline-actions">
                <button
                  type="button"
                  className="primary-pill-btn"
                  onClick={() => runCatAnalysis(capturedImages)}
                >
                  <RefreshCw size={17} />
                  <span>Try Again</span>
                </button>
                <button type="button" className="secondary-pill-btn" onClick={handleResetScan}>
                  <RotateCcw size={17} />
                  <span>New Photo</span>
                </button>
              </div>
            </div>
          )}

          {analysisResult && !analysisResult.isCat && !analyzing && (
            <div className="result-card no-cat-card">
              <div className="no-cat-badge">No Kitty Detected 🐾</div>
              <h2 className="result-heading">Where’s the cat hiding?</h2>
              <p className="result-desc">
                {analysisResult.rejectionReason ||
                  'We couldn’t clearly see a cat in this shot. Try moving closer or making sure the cat’s face or fur is visible.'}
              </p>
              <div className="inline-actions">
                <button type="button" className="primary-pill-btn" onClick={handleResetScan}>
                  <Camera size={18} />
                  <span>Scan Again</span>
                </button>
                <button
                  type="button"
                  className="secondary-pill-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus size={18} />
                  <span>Pick Another Photo</span>
                </button>
              </div>
            </div>
          )}

          {analysisResult?.isCat && analysisResult.primaryMatch && !analyzing && (
            <>
              {/* BREED IDENTIFICATION CARD */}
              <article className="result-card breed-reveal-card">
                <MatchConfidenceExplainer
                  categoryLabel={analysisResult.primaryMatch.category}
                  categoryTone={analysisResult.primaryMatch.tone}
                  confidence={analysisResult.primaryMatch.confidence}
                />

                <h2 className="breed-title">{analysisResult.primaryMatch.name}</h2>

                <div className="meta-chips-row">
                  <span className="meta-chip">Origin: {analysisResult.primaryMatch.origin}</span>
                  <span className="meta-chip">{analysisResult.primaryMatch.coatLength} Coat</span>
                  {analysisResult.coatPattern && (
                    <span className="meta-chip">{analysisResult.coatPattern}</span>
                  )}
                  {analysisResult.eyeColor && (
                    <span className="meta-chip">{analysisResult.eyeColor} Eyes</span>
                  )}
                </div>

                <div className="temperament-row">
                  {analysisResult.primaryMatch.temperament.map((trait) => (
                    <span key={trait} className="trait-tag">
                      {trait}
                    </span>
                  ))}
                </div>

                <p className="result-desc">{analysisResult.primaryMatch.description}</p>

                <div className="fun-fact-box">
                  <strong>Purr Fact:</strong> {analysisResult.primaryMatch.funFact}
                </div>

                {analysisResult.alternatives.length > 0 && (
                  <div className="alternatives-block">
                    <span className="alternatives-label">Also shares traits with:</span>
                    <div className="alternatives-list">
                      {analysisResult.alternatives.map((alt) => (
                        <span key={alt.breedId} className="alt-pill">
                          {alt.name} · {alt.confidence}%
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="engine-footnote">
                  Analyzed via{' '}
                  {analysisResult.engine === 'gemini-vision'
                    ? 'Gemini Feline Vision'
                    : 'On-Device Feline Vision AI'}
                </div>
              </article>

              {/* SAVE TO CAT LIBRARY CARD */}
              {!savedSuccessfully ? (
                <form className="result-card save-cat-form" onSubmit={handleSaveCapturedCat}>
                  <h3 className="form-section-title">Save to Your Cat Library</h3>

                  <div className="field-group">
                    <div className="field-label-row">
                      <label htmlFor="cat-nickname-input">Cat’s Nickname</label>
                      <button
                        type="button"
                        className="text-chip-btn"
                        onClick={handleCycleCuteName}
                      >
                        <Sparkles size={13} /> Cute name idea
                      </button>
                    </div>
                    <input
                      id="cat-nickname-input"
                      type="text"
                      maxLength={36}
                      className="clean-input"
                      placeholder="e.g. Mochi"
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                    />
                  </div>

                  <div className="field-group">
                    <div className="field-label-row">
                      <span>Choose Library</span>
                      <button
                        type="button"
                        className="text-chip-btn"
                        onClick={() => setCreatingFolder((v) => !v)}
                      >
                        <FolderPlus size={13} /> New library
                      </button>
                    </div>

                    {creatingFolder && (
                      <div className="inline-folder-creator">
                        <input
                          type="text"
                          maxLength={32}
                          className="clean-input"
                          placeholder="Library name (e.g. Tokyo Cats)"
                          value={newFolderName}
                          onChange={(e) => setNewFolderName(e.target.value)}
                        />
                        <button
                          type="button"
                          className="mini-confirm-btn"
                          onClick={handleQuickCreateFolder}
                        >
                          Add
                        </button>
                      </div>
                    )}

                    <div className="chip-scroll-row" role="radiogroup" aria-label="Select cat library">
                      <button
                        type="button"
                        className={`choice-chip ${selectedLibraryId === 'all' ? 'active' : ''}`}
                        onClick={() => setSelectedLibraryId('all')}
                      >
                        All Cats
                      </button>
                      {libraries.map((lib) => (
                        <button
                          key={lib.id}
                          type="button"
                          className={`choice-chip ${selectedLibraryId === lib.id ? 'active' : ''}`}
                          onClick={() => setSelectedLibraryId(lib.id)}
                        >
                          {lib.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="field-group">
                    <label htmlFor="cat-location-input">Where did you meet?</label>
                    <div className="chip-scroll-row">
                      {SPOT_TAGS.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          className={`choice-chip ${spotTag === tag ? 'active' : ''}`}
                          onClick={() => setSpotTag(spotTag === tag ? '' : tag)}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                    <div className="input-with-icon">
                      <MapPin size={16} className="input-leading-icon" />
                      <input
                        id="cat-location-input"
                        type="text"
                        maxLength={60}
                        className="clean-input padded-left"
                        placeholder="City or spot (optional, e.g. Kyoto)"
                        value={locationLabel}
                        onChange={(e) => setLocationLabel(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="field-group">
                    <label htmlFor="cat-notes-input">Little memory (optional)</label>
                    <input
                      id="cat-notes-input"
                      type="text"
                      maxLength={280}
                      className="clean-input"
                      placeholder="e.g. Purred loudly and asked for chin scratches"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>

                  <div className="form-submit-row">
                    <button type="submit" className="primary-pill-btn full-grow" disabled={saving}>
                      <PawPrintIcon size={19} />
                      <span>{saving ? 'Saving…' : 'Save to Cat Library'}</span>
                    </button>
                    <button type="button" className="secondary-pill-btn" onClick={handleResetScan}>
                      <RotateCcw size={17} />
                      <span>Retake</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="result-card saved-celebration-card" role="status">
                  <div className="saved-check-circle">
                    <Check size={24} />
                  </div>
                  <h3 className="result-heading">Saved {nickname || 'Kitty'}!</h3>
                  <p className="result-desc">
                    Added to your personal cat collection and ready to browse anytime offline.
                  </p>
                  <div className="inline-actions">
                    <button type="button" className="primary-pill-btn" onClick={onOpenLibrary}>
                      <span>Open Cat Library</span>
                    </button>
                    <button type="button" className="secondary-pill-btn" onClick={handleResetScan}>
                      <Camera size={17} />
                      <span>Scan Another Cat</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
};
