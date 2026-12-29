'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';

type Screen = 'landing' | 'layout' | 'mode' | 'camera' | 'gallery' | 'customize' | 'style';
type LayoutCount = 2 | 3;
type ModeType = 'camera' | 'gallery';

interface PhotoArea {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface FrameConfig {
  key: string;
  layout: number;
  label: string;
  type: 'solid' | 'image';
  bg?: string;
  src?: string;
  photoBorderRadius?: number;
  padding?: number;
  gap?: number;
  squareByWidth?: boolean;
  photoAreas?: PhotoArea[];
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
const PHOTO_W = 420;
const PHOTO_H = 420;

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function loadSingleImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function FrameItPage() {
  const [screen, setScreen] = useState<Screen>('landing');
  const [layout, setLayout] = useState<LayoutCount | null>(null);
  const [mode, setMode] = useState<ModeType | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [capturing, setCapturing] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [camError, setCamError] = useState(false);

  const [frames, setFrames] = useState<FrameConfig[]>([]);
  const [selectedFrame, setSelectedFrame] = useState<FrameConfig | null>(null);
  const [dropOpen, setDropOpen] = useState(false);
  const [frameError, setFrameError] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const styleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (screen !== 'camera') {
      stopCamera();
      return;
    }
    let active = true;
    setCamError(false);

    navigator.mediaDevices
      .getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false })
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => {
        if (active) setCamError(true);
      });

    return () => {
      active = false;
      stopCamera();
    };
  }, [screen]);

  useEffect(() => {
    if (screen !== 'style' || !layout) return;
    setFrameError('');
    fetch(`${API_URL}/api/frames?layout=${layout}`)
      .then((res) => {
        if (!res.ok) throw new Error('Gagal memuat frame');
        return res.json();
      })
      .then((data: FrameConfig[]) => {
        setFrames(data);
        setSelectedFrame(data[0] || null);
      })
      .catch(() => {
        setFrameError('Gagal terhubung ke Express (pastikan node server.js masih berjalan di port 5000).');
      });
  }, [screen, layout]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  useEffect(() => {
    if (screen !== 'style' || !selectedFrame || !layout || !styleCanvasRef.current) return;
    const canvas = styleCanvasRef.current;

    const render = async () => {
      const imgs = await Promise.all(photos.map((src) => (src ? loadSingleImage(src) : Promise.resolve(null))));

      if (selectedFrame.type === 'solid') {
        const pad = selectedFrame.padding ?? 18;
        const gap = selectedFrame.gap ?? 10;
        const cw = PHOTO_W + pad * 2;
        const ch = PHOTO_H * layout + gap * (layout - 1) + pad * 2 + 40;
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = selectedFrame.bg || '#ffffff';
        ctx.fillRect(0, 0, cw, ch);

        for (let i = 0; i < layout; i++) {
          const x = pad;
          const y = pad + i * (PHOTO_H + gap);
          drawRoundRect(ctx, x, y, PHOTO_W, PHOTO_H, selectedFrame.photoBorderRadius ?? 12);
          ctx.save();
          ctx.clip();
          const img = imgs[i];
          if (img) {
            const scale = Math.max(PHOTO_W / img.naturalWidth, PHOTO_H / img.naturalHeight);
            const dw = img.naturalWidth * scale;
            const dh = img.naturalHeight * scale;
            ctx.drawImage(img, x + (PHOTO_W - dw) / 2, y + (PHOTO_H - dh) / 2, dw, dh);
          } else {
            ctx.fillStyle = '#000';
            ctx.fillRect(x, y, PHOTO_W, PHOTO_H);
          }
          ctx.restore();
        }

        const isDark = selectedFrame.bg === '#111111';
        ctx.fillStyle = isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.25)';
        ctx.font = 'bold 14px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Frame it!', cw / 2, ch - 12);
      } else if (selectedFrame.src) {
        const frameUrl = selectedFrame.src.startsWith('http')
          ? selectedFrame.src
          : `${API_URL}${selectedFrame.src}`;
        const frameImg = await loadSingleImage(frameUrl);
        if (!frameImg) return;

        const maxH = 700;
        const scale = frameImg.naturalHeight > maxH ? maxH / frameImg.naturalHeight : 1;
        canvas.width = Math.round(frameImg.naturalWidth * scale);
        canvas.height = Math.round(frameImg.naturalHeight * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.drawImage(frameImg, 0, 0, canvas.width, canvas.height);
        const areas = selectedFrame.photoAreas || [];
        for (let i = 0; i < layout && i < areas.length; i++) {
          const area = areas[i];
          const w = canvas.width * area.w;
          const h = selectedFrame.squareByWidth ? w : canvas.height * area.h;
          const x = canvas.width * area.x;
          const y = canvas.height * area.y;

          ctx.save();
          drawRoundRect(ctx, x, y, w, h, selectedFrame.photoBorderRadius ?? 10);
          ctx.clip();
          const img = imgs[i];
          if (img) {
            const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
            const dw = img.naturalWidth * s;
            const dh = img.naturalHeight * s;
            ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
          } else {
            ctx.fillStyle = '#000';
            ctx.fillRect(x, y, w, h);
          }
          ctx.restore();
        }
      }
    };

    render();
  }, [screen, selectedFrame, layout, photos]);

  const startCapture = async () => {
    if (!layout || capturing) return;
    if (photos.length >= layout) {
      setScreen('customize');
      return;
    }
    setCapturing(true);

    for (let t = 3; t >= 1; t--) {
      setCountdown(t);
      await new Promise((r) => setTimeout(r, 1000));
    }
    setCountdown(null);

    const video = videoRef.current;
    if (video) {
      const vw = video.videoWidth || 640;
      const vh = video.videoHeight || 480;
      const side = Math.min(vw, vh);       // ambil sisi terkecil agar 1:1
      const sx = (vw - side) / 2;          // mulai potong dari tengah kiri-kanan
      const sy = (vh - side) / 2;          // mulai potong dari tengah atas-bawah

      const c = document.createElement('canvas');
      c.width = side;
      c.height = side;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(-1, 1);
        ctx.drawImage(video, sx, sy, side, side, -side, 0, side, side);
        ctx.restore();
      }
      setFlash(true);
      setTimeout(() => setFlash(false), 120);
      setPhotos((prev) => [...prev, c.toDataURL('image/jpeg', 0.95)]);
    }
    setCapturing(false);
  }

  const onGalleryChange = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!layout || !e.target.files) return;
    const remaining = layout - photos.length;
    const files = Array.from(e.target.files).slice(0, Math.max(0, remaining));
    e.target.value = '';
    if (files.length === 0) return;

    const urls = await Promise.all(files.map(readFileAsDataURL));
    setPhotos((prev) => [...prev, ...urls].slice(0, layout));
  };

  const downloadPhoto = () => {
    const canvas = styleCanvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `frameit-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const resetAll = () => {
    stopCamera();
    setLayout(null);
    setMode(null);
    setPhotos([]);
    setSelectedFrame(null);
    setScreen('landing');
  };

  const renderStepper = (active: 'layout' | 'mode' | 'snap' | 'customize') => (
    <div className="stepper">
      <div className={`step-item ${active === 'layout' ? 'active' : ''}`}>
        <div className={`step-circle ${active === 'layout' ? 'active' : ''}`}>⊞</div>
        <div className="step-label">Layout</div>
      </div>
      <div className="step-line" />
      <div className={`step-item ${active === 'mode' ? 'active' : ''}`}>
        <div className={`step-circle ${active === 'mode' ? 'active' : ''}`}>📷</div>
        <div className="step-label">Mode</div>
      </div>
      <div className="step-line" />
      <div className={`step-item ${active === 'snap' ? 'active' : ''}`}>
        <div className={`step-circle ${active === 'snap' ? 'active' : ''}`}>⚡</div>
        <div className="step-label">Snap</div>
      </div>
      <div className="step-line" />
      <div className={`step-item ${active === 'customize' ? 'active' : ''}`}>
        <div className={`step-circle ${active === 'customize' ? 'active' : ''}`}>✏️</div>
        <div className="step-label">Customize</div>
      </div>
    </div>
  );

  if (screen === 'landing') {
    return (
      <div className="screen active" id="screen-landing">
        <section className="landing-hero">
          <h1 className="landing-title">Frame it!</h1>
          <p className="landing-subtitle">Frame your best moment</p>
          <div className="landing-previews">
            <div className="strip-cluster left-cluster">
              <div className="preview-strip ps1">
                <div className="pc tall" />
                <div className="pc" />
                <div className="pc" />
              </div>
              <div className="preview-strip ps2">
                <div className="pc" />
                <div className="pc" />
                <div className="pc" />
              </div>
            </div>
            <div className="hero-center">
              <button className="btn-start" onClick={() => setScreen('layout')}>START</button>
              <p className="scroll-hint">Scroll down for more information<br />∨</p>
            </div>
            <div className="strip-cluster right-cluster">
              <div className="preview-strip ps3">
                <div className="pc" />
                <div className="pc" />
                <div className="pc" />
              </div>
              <div className="preview-strip ps4">
                <div className="pc" />
                <div className="pc" />
                <div className="pc" />
                <div className="pc" />
              </div>
            </div>
          </div>
        </section>

        <section className="how-section">
          <h2 className="how-title">How It Works</h2>
          <p className="how-sub">Take your best photobooth with just 4 steps</p>
          <div className="how-steps">
            <div className="how-card"><div className="how-icon">⊞</div><strong>Choose Layout</strong><p>Select between 2 or 3 pictures layout for your photobooth session.</p></div>
            <div className="how-card"><div className="how-icon">📷</div><strong>Camera or Gallery</strong><p>Decide whether to take new photos with your webcam or use existing ones from your gallery.</p></div>
            <div className="how-card"><div className="how-icon">⚡</div><strong>Cheese!</strong><p>Capture the moment or select your favorite photos from your gallery.</p></div>
            <div className="how-card"><div className="how-icon">✏️</div><strong>Customize</strong><p>Pick your favorite frame style and download your strip instantly.</p></div>
          </div>
        </section>

        <section className="privacy-section">
          <h2 className="privacy-title">Privacy Policy</h2>
          <div className="privacy-block">
            <div className="privacy-icon">🔵</div>
            <div>
              <h3>Photo Privacy</h3>
              <p>We do not store your photos anywhere. All photo processing in Frame it! happens exclusively on your device.</p>
              <ul>
                <li>All photos are processed entirely within your browser</li>
                <li>No images are transmitted to any external servers</li>
                <li>Your photos remain in temporary memory until you close the app</li>
              </ul>
            </div>
          </div>
        </section>

        <footer className="landing-footer">2026 FrameIt. All rights reserved</footer>
      </div>
    );
  }

  if (screen === 'layout') {
    return (
      <div className="screen active" id="screen-layout">
        <div className="page-card">
          {renderStepper('layout')}
          <h2 className="section-title">Pick a Layout</h2>
          <div className="layout-cards">
            <div className={`layout-card ${layout === 2 ? 'selected' : ''}`} onClick={() => setLayout(2)}>
              <div className="lc-slot big" />
              <div className="lc-slot big" />
            </div>
            <div className={`layout-card ${layout === 3 ? 'selected' : ''}`} onClick={() => setLayout(3)}>
              <div className="lc-slot med" />
              <div className="lc-slot med" />
              <div className="lc-slot med" />
            </div>
          </div>
          <div className="selected-label">{layout ? `Selected : ${layout} Frame` : ''}</div>
          <button className="nav-back" onClick={() => setScreen('landing')}>＜</button>
          <button className="nav-next" onClick={() => setScreen('mode')} disabled={!layout}>＞</button>
        </div>
      </div>
    );
  }

  if (screen === 'mode') {
    return (
      <div className="screen active" id="screen-mode">
        <div className="page-card">
          {renderStepper('mode')}
          <h2 className="section-title">Snap Or Gallery</h2>
          <div className="mode-cards">
            <div className={`mode-card ${mode === 'camera' ? 'selected' : ''}`} onClick={() => setMode('camera')}>
              <div className="mode-circle"><span style={{ fontSize: 40 }}>📷</span></div>
              <div className="mode-label">Camera</div>
            </div>
            <div className={`mode-card ${mode === 'gallery' ? 'selected' : ''}`} onClick={() => setMode('gallery')}>
              <div className="mode-circle"><span style={{ fontSize: 40 }}>🖼️</span></div>
              <div className="mode-label">Gallery</div>
            </div>
          </div>
          <button className="nav-back" onClick={() => setScreen('layout')}>＜</button>
          <button
            className="nav-next"
            disabled={!mode}
            onClick={() => {
              setPhotos([]);
              setScreen(mode === 'camera' ? 'camera' : 'gallery');
            }}
          >
            ＞
          </button>
        </div>
      </div>
    );
  }

  if (screen === 'camera' && layout) {
    const done = photos.length >= layout;
    const thumbSize = layout === 3 ? 80 : 100;
    return (
      <div className="screen active" id="screen-camera">
        <div className="page-card">
          {renderStepper('snap')}
          <div className="cam-big">
            <video ref={videoRef} id="webcam" autoPlay muted playsInline style={{ display: camError ? 'none' : 'block' }} />
            <div className={`countdown-overlay ${countdown ? 'show' : ''}`}>{countdown ?? ''}</div>
            <div className={`flash-overlay ${flash ? 'flash' : ''}`} />
            {camError && (
              <div className="cam-error-msg" style={{ display: 'flex' }}>
                <div className="err-icon">📷</div>
                <strong>Kamera tidak bisa diakses</strong>
                <span>Izinkan akses kamera di browser kamu.</span>
              </div>
            )}
          </div>
          <div className="thumbnails">
            {Array.from({ length: layout }).map((_, i) => (
              <div key={i} className="thumb-slot" style={{ width: thumbSize, height: thumbSize }}>
                {photos[i] && <img src={photos[i]} alt={`Foto ${i + 1}`} />}
              </div>
            ))}
          </div>
          <button className="btn-action" onClick={startCapture} disabled={capturing}>
            {done ? 'DONE ✓' : 'START'}
          </button>
          <button className="nav-back" onClick={() => setScreen('mode')}>＜</button>
          <button className="nav-next" onClick={() => setScreen('customize')} disabled={!done}>＞</button>
        </div>
      </div>
    );
  }

  if (screen === 'gallery' && layout) {
    const done = photos.length >= layout;
    const thumbSize = layout === 3 ? 80 : 100;
    const lastPhoto = photos[photos.length - 1];
    return (
      <div className="screen active" id="screen-gallery">
        <div className="page-card">
          {renderStepper('snap')}
          <div className="cam-big gallery-big" onClick={() => fileInputRef.current?.click()}>
            {lastPhoto ? (
              <img id="galleryPreview" src={lastPhoto} alt="Preview" style={{ display: 'block' }} />
            ) : (
              <div className="gallery-placeholder">
                <span className="ph-icon">🖼️</span>
                <span>Tap to select photos</span>
                <span className="ph-hint">Select {layout} photos</span>
              </div>
            )}
          </div>
          <input ref={fileInputRef} id="galleryFileInput" type="file" accept="image/*" multiple onChange={onGalleryChange} />
          <div className="thumbnails">
            {Array.from({ length: layout }).map((_, i) => (
              <div key={i} className="thumb-slot" style={{ width: thumbSize, height: thumbSize }}>
                {photos[i] && <img src={photos[i]} alt={`Galeri ${i + 1}`} />}
              </div>
            ))}
          </div>
          <button className="btn-action" onClick={() => fileInputRef.current?.click()}>INPUT</button>
          <button className="nav-back" onClick={() => setScreen('mode')}>＜</button>
          <button className="nav-next" onClick={() => setScreen('customize')} disabled={!done}>＞</button>
        </div>
      </div>
    );
  }

  if (screen === 'customize') {
    return (
      <div className="screen active" id="screen-customize">
        <div className="page-card">
          {renderStepper('customize')}
          <div className="customize-photos">
            {photos.map((url, i) => (
              <div key={i} className="customize-photo">
                <img src={url} alt={`Hasil ${i + 1}`} />
              </div>
            ))}
          </div>
          <button
            className="btn-action"
            onClick={() => {
              setPhotos([]);
              setScreen(mode === 'camera' ? 'camera' : 'gallery');
            }}
          >
            RETAKE
          </button>
          <button className="nav-back" onClick={() => setScreen(mode === 'camera' ? 'camera' : 'gallery')}>＜</button>
          <button className="nav-next" onClick={() => setScreen('style')}>＞</button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen active scrollable" id="screen-style">
      <div className="page-card style-card">
        {renderStepper('customize')}
        <h2 className="section-title">Pick a style!</h2>
        {frameError && <p style={{ color: '#fff', fontWeight: 700, marginBottom: 12 }}>{frameError}</p>}
        <div className="style-strip-wrap">
          <canvas ref={styleCanvasRef} id="styleCanvas" />
        </div>
        <div className="frame-dropdown-wrap" ref={dropdownRef}>
          <button className="frame-dropdown-btn" onClick={() => setDropOpen((o) => !o)}>
            {selectedFrame?.label || 'Frame'} &nbsp;∨
          </button>
          <div className={`frame-dropdown-list ${dropOpen ? 'open' : ''}`}>
            {frames.map((f) => (
              <div
                key={f.key}
                className={`frame-option ${selectedFrame?.key === f.key ? 'active' : ''}`}
                onClick={() => {
                  setSelectedFrame(f);
                  setDropOpen(false);
                }}
              >
                {f.label}
              </div>
            ))}
          </div>
        </div>
        <button className="btn-download" onClick={downloadPhoto}>Download</button>
        <button className="nav-back" onClick={() => setScreen('customize')}>＜</button>
        <button className="nav-next" onClick={resetAll}>＞</button>
      </div>
    </div>
  );
}
