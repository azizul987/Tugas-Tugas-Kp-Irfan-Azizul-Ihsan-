import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FrameItem, FrameService } from '../../services/frame.service';

type Screen = 'landing' | 'layout' | 'mode' | 'camera' | 'gallery' | 'customize' | 'style';
type LayoutCount = 2 | 3;
type ModeType = 'camera' | 'gallery';

const API_URL = 'http://localhost:5000';
const PHOTO_W = 420;
const PHOTO_H = 420; // Persegi 1:1

function drawRoundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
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

@Component({
  selector: 'app-booth',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (screen() === 'landing') {
      <div class="screen" id="screen-landing">
        <section class="landing-hero">
          <h1 class="landing-title">Frame it!</h1>
          <p class="landing-subtitle">Frame your best moment</p>
          <div class="landing-previews">
            <div class="strip-cluster">
              <div class="preview-strip ps1"><div class="pc tall"></div><div class="pc"></div><div class="pc"></div></div>
              <div class="preview-strip ps2"><div class="pc"></div><div class="pc"></div><div class="pc"></div></div>
            </div>
            <div class="hero-center">
              <button class="btn-start" (click)="screen.set('layout')">START</button>
              <p class="scroll-hint">Scroll down for more information<br />∨</p>
            </div>
            <div class="strip-cluster">
              <div class="preview-strip ps3"><div class="pc"></div><div class="pc"></div><div class="pc"></div></div>
              <div class="preview-strip ps4"><div class="pc"></div><div class="pc"></div><div class="pc"></div><div class="pc"></div></div>
            </div>
          </div>
        </section>

        <section class="how-section">
          <h2 class="how-title">How It Works</h2>
          <p class="how-sub">Take your best photobooth with just 4 steps</p>
          <div class="how-steps">
            <div class="how-card"><div class="how-icon">⊞</div><strong>Choose Layout</strong><p>Select between 2 or 3 pictures layout for your session.</p></div>
            <div class="how-card"><div class="how-icon">📷</div><strong>Camera or Gallery</strong><p>Take new photos with your webcam or pick from your gallery.</p></div>
            <div class="how-card"><div class="how-icon">⚡</div><strong>Cheese!</strong><p>Capture the moment with a 3-second countdown.</p></div>
            <div class="how-card"><div class="how-icon">✏️</div><strong>Customize</strong><p>Pick your favorite frame style and download instantly.</p></div>
          </div>
        </section>

        <section class="privacy-section">
          <h2 class="privacy-title">Privacy Policy</h2>
          <div class="privacy-block">
            <div class="privacy-icon">🔵</div>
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

        <footer class="landing-footer">2026 FrameIt. All rights reserved</footer>
      </div>
    }

    @if (screen() === 'layout') {
      <div class="screen">
        <div class="page-card">
          <div class="stepper">
            <div class="step-item active"><div class="step-circle active">⊞</div><div class="step-label">Layout</div></div>
            <div class="step-line"></div>
            <div class="step-item"><div class="step-circle">📷</div><div class="step-label">Mode</div></div>
            <div class="step-line"></div>
            <div class="step-item"><div class="step-circle">⚡</div><div class="step-label">Snap</div></div>
            <div class="step-line"></div>
            <div class="step-item"><div class="step-circle">✏️</div><div class="step-label">Customize</div></div>
          </div>
          <h2 class="section-title">Pick a Layout</h2>
          <div class="layout-cards">
            <div class="layout-card" [class.selected]="layout() === 2" (click)="layout.set(2)">
              <div class="lc-slot big"></div><div class="lc-slot big"></div>
            </div>
            <div class="layout-card" [class.selected]="layout() === 3" (click)="layout.set(3)">
              <div class="lc-slot med"></div><div class="lc-slot med"></div><div class="lc-slot med"></div>
            </div>
          </div>
          <div class="selected-label">{{ layout() ? 'Selected : ' + layout() + ' Frame' : '' }}</div>
          <button class="nav-back" (click)="screen.set('landing')">＜</button>
          <button class="nav-next" [disabled]="!layout()" (click)="screen.set('mode')">＞</button>
        </div>
      </div>
    }

    @if (screen() === 'mode') {
      <div class="screen">
        <div class="page-card">
          <div class="stepper">
            <div class="step-item"><div class="step-circle">⊞</div><div class="step-label">Layout</div></div>
            <div class="step-line"></div>
            <div class="step-item active"><div class="step-circle active">📷</div><div class="step-label">Mode</div></div>
            <div class="step-line"></div>
            <div class="step-item"><div class="step-circle">⚡</div><div class="step-label">Snap</div></div>
            <div class="step-line"></div>
            <div class="step-item"><div class="step-circle">✏️</div><div class="step-label">Customize</div></div>
          </div>
          <h2 class="section-title">Snap Or Gallery</h2>
          <div class="mode-cards">
            <div class="mode-card" [class.selected]="mode() === 'camera'" (click)="mode.set('camera')">
              <div class="mode-circle"><span style="font-size:40px">📷</span></div>
              <div class="mode-label">Camera</div>
            </div>
            <div class="mode-card" [class.selected]="mode() === 'gallery'" (click)="mode.set('gallery')">
              <div class="mode-circle"><span style="font-size:40px">🖼️</span></div>
              <div class="mode-label">Gallery</div>
            </div>
          </div>
          <button class="nav-back" (click)="screen.set('layout')">＜</button>
          <button class="nav-next" [disabled]="!mode()" (click)="goToSnap()">＞</button>
        </div>
      </div>
    }

    @if (screen() === 'camera') {
      <div class="screen">
        <div class="page-card">
          <div class="stepper">
            <div class="step-item"><div class="step-circle">⊞</div><div class="step-label">Layout</div></div>
            <div class="step-line"></div>
            <div class="step-item"><div class="step-circle">📷</div><div class="step-label">Mode</div></div>
            <div class="step-line"></div>
            <div class="step-item active"><div class="step-circle active">⚡</div><div class="step-label">Snap</div></div>
            <div class="step-line"></div>
            <div class="step-item"><div class="step-circle">✏️</div><div class="step-label">Customize</div></div>
          </div>

          <div class="cam-big">
            <video
              #webcam
              id="webcam"
              autoplay
              muted
              playsinline
              [style.display]="activeCamPreviewUrl() || camError() ? 'none' : 'block'"
            ></video>

            @if (activeCamPreviewUrl()) {
              <img class="preview-photo-img" [src]="activeCamPreviewUrl()" alt="Preview foto" />
              <button class="btn-back-cam" (click)="activePreviewIdx.set(null)">Kembali ke Kamera</button>
            }

            <div class="countdown-overlay" [class.show]="countdown() !== null">{{ countdown() ?? '' }}</div>
            <div class="flash-overlay" [class.flash]="flash()"></div>

            @if (camError() && !activeCamPreviewUrl()) {
              <div class="cam-error-msg">
                <div class="err-icon">📷</div>
                <strong>Izinkan akses kamera terlebih dahulu</strong>
                <span>Aktifkan izin kamera pada ikon gembok/kamera di browser Anda.</span>
              </div>
            }
          </div>

          @if (camWarning()) {
            <p class="cam-warning">{{ camWarning() }}</p>
          }

          <div class="thumbnails">
            @for (idx of slotIndexes(); track idx) {
              <div
                class="thumb-slot"
                [class.clickable]="!!photos()[idx]"
                [class.active-thumb]="activePreviewIdx() === idx && !!photos()[idx]"
                [style.width.px]="thumbSize()"
                [style.height.px]="thumbSize()"
                (click)="toggleCameraPreview(idx)"
              >
                @if (photos()[idx]) { <img [src]="photos()[idx]" alt="Foto" /> }
              </div>
            }
          </div>
            @if (showTimerHint()) {
            <p class="timer-hint">Setelah menekan tombol "START", timer akan menghitung mundur 3 detik.</p>
          }
          @if (isDone()) {
            <button class="btn-action" (click)="openRetakeConfirm()">RETAKE</button>
          } @else {
            <button class="btn-action" (click)="startCapture()" [disabled]="capturing()">START</button>
          }

          <button class="nav-back" (click)="backFromCamera()">＜</button>
          <button class="nav-next" [disabled]="!isDone()" (click)="goToCustomize()">＞</button>
        </div>
      </div>
    }

    @if (screen() === 'gallery') {
      <div class="screen">
        <div class="page-card">
          <div class="stepper">
            <div class="step-item"><div class="step-circle">⊞</div><div class="step-label">Layout</div></div>
            <div class="step-line"></div>
            <div class="step-item"><div class="step-circle">📷</div><div class="step-label">Mode</div></div>
            <div class="step-line"></div>
            <div class="step-item active"><div class="step-circle active">⚡</div><div class="step-label">Snap</div></div>
            <div class="step-line"></div>
            <div class="step-item"><div class="step-circle">✏️</div><div class="step-label">Customize</div></div>
          </div>

          <div class="cam-big gallery-big" (click)="!isDone() && triggerFileInput()">
            @if (activeGalleryPreviewUrl()) {
              <img id="galleryPreview" [src]="activeGalleryPreviewUrl()" alt="Preview" />
            } @else {
              <div class="gallery-placeholder">
                <span class="ph-icon">🖼️</span>
                <span>Tap to select photos</span>
                <span class="ph-hint">Select {{ emptySlotCount() }} photo(s)</span>
              </div>
            }
          </div>
          <input #fileInput type="file" accept="image/*" multiple style="display:none" (change)="onGalleryChange($event)" />

          <div class="thumbnails">
            @for (idx of slotIndexes(); track idx) {
              <div
                class="thumb-slot"
                [class.clickable]="!!photos()[idx]"
                [class.active-thumb]="activePreviewIdx() === idx && !!photos()[idx]"
                [style.width.px]="thumbSize()"
                [style.height.px]="thumbSize()"
                (click)="selectGalleryPreview(idx)"
              >
                @if (photos()[idx]) { <img [src]="photos()[idx]" alt="Galeri" /> }
              </div>
            }
          </div>

          @if (isDone()) {
            <button class="btn-action" (click)="openRetakeConfirm()">RETAKE</button>
          } @else {
            <button class="btn-action" (click)="triggerFileInput()">INPUT</button>
          }

          <button class="nav-back" (click)="screen.set('mode')">＜</button>
          <button class="nav-next" [disabled]="!isDone()" (click)="goToCustomize()">＞</button>
        </div>
      </div>
    }

    @if (screen() === 'customize') {
      <div class="screen">
        <div class="page-card">
          <div class="stepper">
            <div class="step-item"><div class="step-circle">⊞</div><div class="step-label">Layout</div></div>
            <div class="step-line"></div>
            <div class="step-item"><div class="step-circle">📷</div><div class="step-label">Mode</div></div>
            <div class="step-line"></div>
            <div class="step-item"><div class="step-circle">⚡</div><div class="step-label">Snap</div></div>
            <div class="step-line"></div>
            <div class="step-item active"><div class="step-circle active">✏️</div><div class="step-label">Customize</div></div>
          </div>
          <div class="customize-photos">
            @for (url of photos(); track $index) {
              <div class="customize-photo"><img [src]="url" alt="Hasil" /></div>
            }
          </div>
          <button class="btn-action" (click)="openRetakeConfirm()">RETAKE</button>
          <button class="nav-back" (click)="backToSnap()">＜</button>
          <button class="nav-next" (click)="goToStyle()">＞</button>
        </div>
      </div>
    }

    @if (screen() === 'style') {
      <div class="screen scrollable">
        <div class="page-card style-card">
          <div class="stepper">
            <div class="step-item"><div class="step-circle">⊞</div><div class="step-label">Layout</div></div>
            <div class="step-line"></div>
            <div class="step-item"><div class="step-circle">📷</div><div class="step-label">Mode</div></div>
            <div class="step-line"></div>
            <div class="step-item"><div class="step-circle">⚡</div><div class="step-label">Snap</div></div>
            <div class="step-line"></div>
            <div class="step-item active"><div class="step-circle active">✏️</div><div class="step-label">Customize</div></div>
          </div>
          <h2 class="section-title">Pick a style!</h2>
          @if (frameError()) {
            <p class="err-banner">{{ frameError() }}</p>
          }
          <div class="style-strip-wrap">
            <canvas #styleCanvas id="styleCanvas"></canvas>
          </div>
          <div class="frame-dropdown-wrap" (click)="$event.stopPropagation()">
            <button class="frame-dropdown-btn" (click)="dropOpen.set(!dropOpen())">
              {{ selectedFrame()?.label || 'Frame' }} &nbsp;∨
            </button>
            <div class="frame-dropdown-list" [class.open]="dropOpen()">
              @for (f of frames(); track f.key) {
                <div class="frame-option" [class.active]="selectedFrame()?.key === f.key" (click)="selectFrame(f)">
                  {{ f.label }}
                </div>
              }
            </div>
          </div>
          <button class="btn-download" (click)="downloadPhoto()">Download</button>
          <button class="nav-back" (click)="screen.set('customize')">＜</button>
          <button class="nav-next" (click)="resetAll()">＞</button>
        </div>
      </div>
    }

    <!-- MODAL 1: KONFIRMASI RETAKE -->
    @if (retakeModalStep() === 'confirm') {
      <div class="modal-backdrop">
        <div class="modal-box">
          <h3>Apakah Anda yakin ingin mengganti foto?</h3>
          <p>Foto yang dipilih akan diganti dengan foto baru.</p>
          <div class="modal-actions">
            <button class="btn-modal-no" (click)="closeRetakeModal()">Tidak</button>
            <button class="btn-modal-yes" (click)="goToRetakeSelect()">Ya</button>
          </div>
        </div>
      </div>
    }

    <!-- MODAL 2: PILIH FOTO YANG INGIN DIULANG -->
    @if (retakeModalStep() === 'select') {
      <div class="modal-backdrop">
        <div class="modal-box modal-wide">
          <h3>Pilih foto yang ingin diganti</h3>
          <p>Centang foto mana saja yang ingin di-retake / upload ulang.</p>
          <div class="retake-grid">
            @for (idx of slotIndexes(); track idx) {
              <label class="retake-card" [class.checked]="isRetakeSelected(idx)">
                <input
                  type="checkbox"
                  [checked]="isRetakeSelected(idx)"
                  (change)="toggleRetakeChoice(idx)"
                />
                <div class="retake-img-wrap">
                  @if (photos()[idx]) {
                    <img [src]="photos()[idx]" alt="Foto {{ idx + 1 }}" />
                  }
                </div>
                <span>Foto {{ idx + 1 }}</span>
              </label>
            }
          </div>
          <div class="modal-actions">
            <button class="btn-modal-no" (click)="closeRetakeModal()">Batal</button>
            <button
              class="btn-modal-yes"
              [disabled]="selectedRetake().length === 0"
              (click)="applySelectedRetake()"
            >
              Ganti Foto ({{ selectedRetake().length }})
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    :host { display: block; font-family: 'Nunito', system-ui, sans-serif; }
    * { box-sizing: border-box; }
    .screen { display: flex; flex-direction: column; align-items: center; width: 100vw; height: 100vh; background: #87CEEB; position: fixed; inset: 0; overflow-y: auto; }
    #screen-landing { align-items: stretch; }
    .page-card { background: #87CEEB; border-radius: 28px; width: min(980px, 95vw); min-height: min(600px, 92vh); height : auto; flex-shrink: 0; display: flex; flex-direction: column; align-items: center; padding: 32px 44px 100px; position: relative; box-shadow: 0 4px 20px rgba(0,0,0,0.12); margin: 24 px auto; }
    .style-card { min-height: auto; padding-bottom: 40px; }
    .stepper { display: flex; align-items: center; margin-bottom: 28px; }
    .step-item { display: flex; flex-direction: column; align-items: center; gap: 5px; }
    .step-circle { width: 50px; height: 50px; border-radius: 50%; background: rgba(255,255,255,0.3); display: flex; align-items: center; justify-content: center; font-size: 20px; }
    .step-circle.active { background: #fff; box-shadow: 0 0 0 4px rgba(255,255,255,0.3); }
    .step-label { font-size: 11px; font-weight: 700; color: rgba(255,255,255,0.65); }
    .step-item.active .step-label { color: #fff; }
    .step-line { width: 50px; height: 3px; background: rgba(255,255,255,0.3); margin-bottom: 20px; }
    .section-title { font-size: clamp(26px,4vw,38px); font-weight: 900; color: #fff; margin: 0 0 24px; text-align: center; }
    .nav-back, .nav-next { position: absolute; bottom: 32px; width: 64px; height: 64px; border-radius: 50%; background: rgba(255,255,255,0.5); border: none; cursor: pointer; font-size: 28px; font-weight: 900; color: #fff; display: flex; align-items: center; justify-content: center; }
    .nav-back { left: 36px; } .nav-next { right: 36px; }
    .nav-back:disabled, .nav-next:disabled { opacity: 0.3; cursor: not-allowed; }
    .btn-action, .btn-download { background: #5b8fa8; color: #fff; border: none; border-radius: 12px; padding: 13px 52px; font-size: 18px; font-weight: 800; cursor: pointer; letter-spacing: 1px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); margin-top: 14px; }
    .btn-action:disabled { opacity: 0.45; cursor: not-allowed; }
    .layout-cards, .mode-cards { display: flex; gap: 48px; justify-content: center; align-items: center; flex: 1; }
    .layout-card { background: rgba(100,170,200,0.42); border-radius: 20px; padding: 18px 16px; cursor: pointer; display: flex; flex-direction: column; gap: 8px; border: 3px solid transparent; width: 200px; }
    .layout-card.selected, .mode-card.selected { background: #4e8da8; border-color: rgba(255,255,255,0.5); }
    .lc-slot { background: rgba(255,255,255,0.22); border-radius: 10px; width: 100%; }
    .lc-slot.big { height: 90px; } .lc-slot.med { height: 60px; }
    .selected-label { font-size: 18px; font-weight: 900; color: #fff; margin-top: 6px; min-height: 28px; }
    .mode-card { background: rgba(100,170,200,0.42); border-radius: 20px; padding: 24px 20px 18px; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 14px; border: 3px solid transparent; width: 200px; min-height: 220px; }
    .mode-circle { width: 110px; height: 110px; border-radius: 50%; background: #fff; display: flex; align-items: center; justify-content: center; }
    .mode-label { font-size: 20px; font-weight: 900; color: #fff; }
    .cam-big { width: min(520px, 68vh, 86vw); height: min(520px, 68vh, 86vw); flex-shrink: 0; position: relative; background: #000; border-radius: 18px; overflow: hidden; display: flex; align-items: center; justify-content: center; }
    #webcam { width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); display: block; }
    .preview-photo-img { width: 100%; height: 100%; object-fit: contain; background: #000; display: block; }
    .btn-back-cam { position: absolute; top: 10px; right: 10px; background: rgba(0,0,0,0.65); color: #fff; border: 1px solid rgba(255,255,255,0.5); border-radius: 999px; padding: 6px 12px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .cam-warning { margin: 10px 0 0; padding: 6px 14px; background: #ffe7e7; color: #b42318; border-radius: 8px; font-size: 13px; font-weight: 700; }
    .timer-hint { margin: 10px 0 4px; font-size: 13.5px; font-weight: 700; color: #4f6470; text-align: center; }
    .countdown-overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 100px; font-weight: 900; color: #fff; opacity: 0; pointer-events: none; background: rgba(0,0,0,0.3); }
    .countdown-overlay.show { opacity: 1; }
    .flash-overlay { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; transition: opacity 0.07s; }
    .flash-overlay.flash { opacity: 1; }
    .cam-error-msg { color: #fff; font-size: 14px; text-align: center; padding: 20px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .err-icon { font-size: 40px; }
    .gallery-big { cursor: pointer; }
    .gallery-placeholder { display: flex; flex-direction: column; align-items: center; gap: 10px; color: rgba(255,255,255,0.6); font-size: 14px; font-weight: 700; }
    .ph-icon { font-size: 46px; } .ph-hint { font-size: 12px; opacity: 0.7; }
    #galleryPreview { width: 100%; height: 100%; object-fit: contain; background: #fff; display: block; }
    .thumbnails { display: flex; gap: 14px; justify-content: center; margin-top: 20px; margin-bottom: 3px }
    .thumb-slot { background: #000; border-radius: 10px; overflow: hidden; border: 2px solid rgba(0,0,0,0.4); transition: transform 0.15s, border-color 0.15s; }
    .thumb-slot.clickable { cursor: pointer; }
    .thumb-slot.clickable:hover { transform: scale(1.05); }
    .thumb-slot.active-thumb { border: 3px solid #fff; box-shadow: 0 0 0 2px #4a7a93; }
    .thumb-slot img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .customize-photos { display: flex; gap: 20px; justify-content: center; align-items: center; flex: 1; width: 100%; margin-bottom: 8px; }
    .customize-photo { background: #000; border-radius: 16px; overflow: hidden; aspect-ratio: 1 / 1; max-width: 240px; flex: 1; }
    .customize-photo img { width: 100%; height: 100%; object-fit: contain; background: #000; display: block; }
    .style-strip-wrap { display: flex; justify-content: center; margin-bottom: 20px; width: 100%; }
    #styleCanvas { border-radius: 12px; max-height: 60vh; max-width: 100%; box-shadow: 0 4px 20px rgba(0,0,0,0.2); object-fit: contain; }
    .frame-dropdown-wrap { position: relative; margin-bottom: 12px; }
    .frame-dropdown-btn { background: transparent; color: #fff; font-weight: 800; font-size: 18px; border: 2.5px solid rgba(255,255,255,0.7); border-radius: 12px; padding: 12px 40px; cursor: pointer; min-width: 200px; }
    .frame-dropdown-list { display: none; position: absolute; top: calc(100% + 6px); left: 0; right: 0; background: #fff; border-radius: 12px; box-shadow: 0 6px 24px rgba(0,0,0,0.15); overflow: hidden; z-index: 50; }
    .frame-dropdown-list.open { display: block; }
    .frame-option { padding: 12px 20px; cursor: pointer; font-weight: 700; font-size: 15px; color: #4a7a93; border-bottom: 1px solid #f0f0f0; }
    .frame-option.active { background: #d0ecf8; }
    .err-banner { color: #fff; font-weight: 700; margin-bottom: 12px; text-align: center; }

    /* MODAL */
    .modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 100; padding: 20px; }
    .modal-box { background: #fff; color: #1f3340; border-radius: 20px; padding: 26px 24px; width: min(380px, 95vw); text-align: center; box-shadow: 0 12px 36px rgba(0,0,0,0.22); }
    .modal-box.modal-wide { width: min(620px, 95vw); }
    .modal-box h3 { margin: 0 0 8px; font-size: 19px; font-weight: 800; }
    .modal-box p { margin: 0 0 18px; font-size: 13.5px; color: #567080; }
    .modal-actions { display: flex; gap: 10px; justify-content: center; margin-top: 18px; }
    .btn-modal-no, .btn-modal-yes { padding: 10px 22px; border-radius: 10px; font-weight: 800; font-size: 14px; border: none; cursor: pointer; }
    .btn-modal-no { background: #e8f0f4; color: #365263; }
    .btn-modal-yes { background: #5b8fa8; color: #fff; }
    .btn-modal-yes:disabled { opacity: 0.4; cursor: not-allowed; }
    .retake-grid { display: flex; gap: 14px; justify-content: center; flex-wrap: wrap; }
    .retake-card { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px; border: 2.5px solid #d5e6ef; border-radius: 14px; cursor: pointer; width: 150px; font-weight: 700; font-size: 13px; }
    .retake-card.checked { border-color: #5b8fa8; background: #e8f5fc; }
    .retake-card input[type="checkbox"] { position: absolute; top: 8px; left: 8px; width: 18px; height: 18px; cursor: pointer; accent-color: #5b8fa8; }
    .retake-img-wrap { width: 100%; aspect-ratio: 1 / 1; background: #000; border-radius: 8px; overflow: hidden; }
    .retake-img-wrap img { width: 100%; height: 100%; object-fit: contain; background: #fff; display: block; }

    /* LANDING */
    .landing-hero { background: #87CEEB; display: flex; flex-direction: column; align-items: center; padding: 48px 20px 24px; text-align: center; min-height: 380px; }
    .landing-title { font-family: 'Pacifico', cursive; font-size: clamp(52px,8vw,90px); color: #fff; line-height: 1; margin: 0 0 8px; }
    .landing-subtitle { font-size: clamp(16px,2.2vw,22px); font-weight: 600; color: rgba(255,255,255,0.88); margin: 0 0 18px; }
    .landing-previews { display: flex; gap: 24px; align-items: center; justify-content: center; flex-wrap: wrap; width: 100%; }
    .hero-center { display: flex; flex-direction: column; align-items: center; gap: 12px; }
    .btn-start { background: #5b8fa8; color: #fff; border: 3px solid rgba(255,255,255,0.6); border-radius: 12px; padding: 16px 60px; font-size: 20px; font-weight: 800; cursor: pointer; letter-spacing: 1.5px; }
    .scroll-hint { font-size: 13px; font-weight: 600; color: rgba(255,255,255,0.75); line-height: 1.8; }
    .strip-cluster { position: relative; width: 230px; height: 200px; flex-shrink: 0; }
    .preview-strip { position: absolute; border-radius: 14px; padding: 10px 8px; display: flex; flex-direction: column; gap: 5px; box-shadow: 0 4px 20px rgba(0,0,0,0.12); }
    .ps1 { background: #c5d5e8; width: 100px; left: 0; top: 8px; transform: rotate(-5deg); }
    .ps2 { background: #d4e4f0; width: 90px; left: 100px; top: 0; transform: rotate(2deg); }
    .ps3 { background: #c8e0f0; width: 88px; right: 70px; top: 0; transform: rotate(-3deg); }
    .ps4 { background: #cce5f5; width: 96px; right: 0; top: 8px; transform: rotate(4deg); }
    .pc { background: #fff; border-radius: 6px; height: 50px; } .pc.tall { height: 75px; }
    .how-section { background: #9ed6ee; padding: 40px 24px; display: flex; flex-direction: column; align-items: center; }
    .how-title { font-size: 30px; font-weight: 900; color: #fff; margin: 0 0 4px; }
    .how-sub { font-size: 14px; color: rgba(255,255,255,0.85); margin: 0 0 28px; }
    .how-steps { display: flex; gap: 16px; flex-wrap: wrap; justify-content: center; max-width: 860px; }
    .how-card { background: rgba(255,255,255,0.22); border-radius: 16px; padding: 20px 16px; flex: 1; min-width: 160px; max-width: 200px; text-align: center; color: #fff; }
    .how-icon { font-size: 28px; margin-bottom: 6px; }
    .how-card p { font-size: 12px; line-height: 1.5; opacity: 0.9; }
    .privacy-section { padding: 40px 32px; max-width: 760px; width: 100%; margin: 0 auto; }
    .privacy-title { font-size: 28px; font-weight: 900; text-align: center; margin-bottom: 24px; color: #222; }
    .privacy-block { display: flex; gap: 16px; color: #444; font-size: 14px; line-height: 1.7; }
    .privacy-icon { font-size: 24px; }
    .landing-footer { background: #fff; width: 100%; padding: 16px 28px; font-size: 13px; color: #888; margin-top: auto; }
  `],
})
export class BoothComponent implements OnDestroy {
  private frameService = inject(FrameService);

  @ViewChild('webcam') videoRef?: ElementRef<HTMLVideoElement>;
  @ViewChild('fileInput') fileInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('styleCanvas') styleCanvasRef?: ElementRef<HTMLCanvasElement>;

  screen = signal<Screen>('landing');
  layout = signal<LayoutCount | null>(null);
  mode = signal<ModeType | null>(null);
  photos = signal<string[]>([]);
  capturing = signal(false);
  countdown = signal<number | null>(null);
  flash = signal(false);

  cameraReady = signal(false);
  camError = signal(false);
  camWarning = signal('');
  showTimerHint = signal(false);
  private hintTimer: ReturnType<typeof setTimeout> | null = null;


  activePreviewIdx = signal<number | null>(null);
  retakeModalStep = signal<'none' | 'confirm' | 'select'>('none');
  selectedRetake = signal<number[]>([]);

  frames = signal<FrameItem[]>([]);
  selectedFrame = signal<FrameItem | null>(null);
  dropOpen = signal(false);
  frameError = signal('');

  private stream: MediaStream | null = null;

  @HostListener('document:click')
  onDocClick() {
    this.dropOpen.set(false);
  }

  slotIndexes() {
    return Array.from({ length: this.layout() ?? 0 }, (_, i) => i);
  }

  thumbSize() {
    return this.layout() === 3 ? 80 : 100;
  }

  isDone() {
    const l = this.layout();
    const list = this.photos();
    return !!l && list.length === l && list.every((p) => !!p);
  }

  emptySlotCount() {
    const l = this.layout() ?? 0;
    const filled = this.photos().filter(Boolean).length;
    return Math.max(0, l - filled);
  }

  activeCamPreviewUrl(): string | null {
    const idx = this.activePreviewIdx();
    if (idx === null) return null;
    return this.photos()[idx] || null;
  }

  activeGalleryPreviewUrl(): string | null {
    const idx = this.activePreviewIdx();
    if (idx !== null && this.photos()[idx]) return this.photos()[idx];
    const list = this.photos();
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i]) return list[i];
    }
    return null;
  }

  toggleCameraPreview(idx: number) {
    if (!this.photos()[idx]) return;
    this.activePreviewIdx.set(this.activePreviewIdx() === idx ? null : idx);
  }

  selectGalleryPreview(idx: number) {
    if (!this.photos()[idx]) return;
    this.activePreviewIdx.set(idx);
  }

  goToSnap() {
    const l = this.layout() ?? 0;
    this.photos.set(Array(l).fill(''));
    this.activePreviewIdx.set(null);
    this.camWarning.set('');
    if (this.mode() === 'camera') {
      this.screen.set('camera');
      setTimeout(() => this.initCamera(), 0);
    } else {
      this.screen.set('gallery');
    }
  }

  private async initCamera() {
    this.stopCamera();
    this.camError.set(false);
    this.camWarning.set('');
    this.cameraReady.set(false);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      });
      this.stream = stream;
      const video = this.videoRef?.nativeElement;
      if (video) {
        video.srcObject = stream;
        video.onloadedmetadata = () => {
          video.play().catch(() => {});
          this.cameraReady.set(true);
          this.camWarning.set('');
        };
      }
    } catch {
      this.cameraReady.set(false);
      this.camError.set(true);
    }
  }

  stopCamera() {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.cameraReady.set(false);
    this.triggerTimerHint();
  }
       private triggerTimerHint() {
    if (this.hintTimer) clearTimeout(this.hintTimer);
    this.showTimerHint.set(true);
    this.hintTimer = setTimeout(() => {
      this.showTimerHint.set(false);
      this.hintTimer = null;
     }, 6500); // 5,5 detik lalu hilang
   }

  

  backFromCamera() {
    this.stopCamera();
    this.screen.set('mode');
  }

  private nextEmptySlot(): number {
    const list = this.photos();
    const l = this.layout() ?? 0;
    for (let i = 0; i < l; i++) {
      if (!list[i]) return i;
    }
    return -1;
  }

  async startCapture() {
    if (this.capturing() || this.isDone()) return;

    // Wajib izinkan kamera terlebih dahulu
    if (!this.cameraReady() || !this.stream) {
      this.camWarning.set('Izinkan akses kamera terlebih dahulu');
      return;
    }

    const slotIdx = this.nextEmptySlot();
    if (slotIdx === -1) return;

    // Pastikan kembali ke tampilan kamera live sebelum hitung mundur
    this.activePreviewIdx.set(null);
    this.camWarning.set('');
    this.capturing.set(true);

    for (let t = 3; t >= 1; t--) {
      this.countdown.set(t);
      await new Promise((r) => setTimeout(r, 1000));
    }
    this.countdown.set(null);

    const video = this.videoRef?.nativeElement;
    if (video && video.videoWidth > 0 && video.videoHeight > 0) {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const side = Math.min(vw, vh);
      const sx = (vw - side) / 2;
      const sy = (vh - side) / 2;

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
      this.flash.set(true);
      setTimeout(() => this.flash.set(false), 120);

      const url = c.toDataURL('image/jpeg', 0.95);
      this.photos.update((prev) => {
        const next = [...prev];
        next[slotIdx] = url;
        return next;
      });
    } else {
      this.camWarning.set('Izinkan akses kamera terlebih dahulu');
    }

    this.capturing.set(false);
  }

  triggerFileInput() {
    this.fileInputRef?.nativeElement.click();
  }

  async onGalleryChange(e: Event) {
    const input = e.target as HTMLInputElement;
    const l = this.layout();
    if (!l || !input.files) return;

    const emptySlots = this.slotIndexes().filter((i) => !this.photos()[i]);
    const files = Array.from(input.files).slice(0, emptySlots.length);
    input.value = '';
    if (files.length === 0) return;

    const urls = await Promise.all(files.map(readFileAsDataURL));
    this.photos.update((prev) => {
      const next = [...prev];
      urls.forEach((url, k) => {
        next[emptySlots[k]] = url;
      });
      return next;
    });
    this.activePreviewIdx.set(emptySlots[urls.length - 1]);
  }

  // ─── MODAL RETAKE ─────────────────────────────────────────
  openRetakeConfirm() {
    this.selectedRetake.set([]);
    this.retakeModalStep.set('confirm');
  }

  closeRetakeModal() {
    this.retakeModalStep.set('none');
    this.selectedRetake.set([]);
  }

  goToRetakeSelect() {
    this.retakeModalStep.set('select');
  }

  isRetakeSelected(idx: number) {
    return this.selectedRetake().includes(idx);
  }

  toggleRetakeChoice(idx: number) {
    this.selectedRetake.update((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  }

  applySelectedRetake() {
    const chosen = this.selectedRetake();
    if (chosen.length === 0) return;

    this.photos.update((prev) => {
      const next = [...prev];
      chosen.forEach((idx) => (next[idx] = ''));
      return next;
    });

    this.activePreviewIdx.set(null);
    this.closeRetakeModal();

    if (this.mode() === 'camera') {
      this.screen.set('camera');
      setTimeout(() => this.initCamera(), 0);
    } else {
      this.screen.set('gallery');
    }
  }

  goToCustomize() {
    this.stopCamera();
    this.activePreviewIdx.set(null);
    this.screen.set('customize');
  }

  backToSnap() {
    this.activePreviewIdx.set(null);
    if (this.mode() === 'camera') {
      this.screen.set('camera');
      setTimeout(() => this.initCamera(), 0);
    } else {
      this.screen.set('gallery');
    }
  }

  goToStyle() {
    const l = this.layout();
    if (!l) return;
    this.screen.set('style');
    this.frameError.set('');
    this.frameService.getFrames(l).subscribe({
      next: (data) => {
        this.frames.set(data);
        this.selectedFrame.set(data[0] || null);
        setTimeout(() => this.renderCanvas(), 0);
      },
      error: () =>
        this.frameError.set('Gagal terhubung ke Express (pastikan node server.js berjalan di port 5000).'),
    });
  }

  selectFrame(f: FrameItem) {
    this.selectedFrame.set(f);
    this.dropOpen.set(false);
    this.renderCanvas();
  }

  async renderCanvas() {
    const canvas = this.styleCanvasRef?.nativeElement;
    const frame = this.selectedFrame();
    const l = this.layout();
    if (!canvas || !frame || !l) return;

    const imgs = await Promise.all(this.photos().map((src) => (src ? loadSingleImage(src) : Promise.resolve(null))));

    if (frame.type === 'solid') {
      const pad = frame.padding ?? 18;
      const gap = frame.gap ?? 10;
      const cw = PHOTO_W + pad * 2;
      const ch = PHOTO_H * l + gap * (l - 1) + pad * 2 + 40;
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = frame.bg || '#ffffff';
      ctx.fillRect(0, 0, cw, ch);

      for (let i = 0; i < l; i++) {
        const x = pad;
        const y = pad + i * (PHOTO_H + gap);
        drawRoundRect(ctx, x, y, PHOTO_W, PHOTO_H, frame.photoBorderRadius ?? 12);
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

      const isDark = frame.bg === '#111111';
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.25)';
      ctx.font = 'bold 14px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Frame it!', cw / 2, ch - 12);
    } else if (frame.src) {
      const frameUrl = frame.src.startsWith('http') ? frame.src : `${API_URL}${frame.src}`;
      const frameImg = await loadSingleImage(frameUrl);
      if (!frameImg) return;

      const maxH = 700;
      const scale = frameImg.naturalHeight > maxH ? maxH / frameImg.naturalHeight : 1;
      canvas.width = Math.round(frameImg.naturalWidth * scale);
      canvas.height = Math.round(frameImg.naturalHeight * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(frameImg, 0, 0, canvas.width, canvas.height);
      const areas = frame.photoAreas || [];
      for (let i = 0; i < l && i < areas.length; i++) {
        const area = areas[i];
        const w = canvas.width * area.w;
        const h = frame.squareByWidth ? w : canvas.height * area.h;
        const x = canvas.width * area.x;
        const y = canvas.height * area.y;

        ctx.save();
        drawRoundRect(ctx, x, y, w, h, frame.photoBorderRadius ?? 10);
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
  }

  downloadPhoto() {
    const canvas = this.styleCanvasRef?.nativeElement;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `frameit-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  resetAll() {
    this.stopCamera();
    this.layout.set(null);
    this.mode.set(null);
    this.photos.set([]);
    this.selectedFrame.set(null);
    this.activePreviewIdx.set(null);
    this.screen.set('landing');
  }

  ngOnDestroy() {
    this.stopCamera();
  }
}
