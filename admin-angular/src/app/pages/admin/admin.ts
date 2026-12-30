import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FrameItem, FrameService } from '../../services/frame.service';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    @if (!isLoggedIn()) {
      <div class="login-page">
        <div class="login-card">
          <h1>Admin Access</h1>
          <p>Masukkan PIN admin untuk mengelola frame <strong>Frame it!</strong></p>

          @if (loginError()) {
            <div class="alert error">{{ loginError() }}</div>
          }

          <form (ngSubmit)="submitLogin()" class="login-form">
            <input
              type="password"
              [(ngModel)]="pinInput"
              name="pin"
              placeholder="Masukkan PIN..."
              autocomplete="off"
              required
            />
            <button type="submit" class="btn-primary">Masuk</button>
          </form>

          <a routerLink="/" class="back-link">← Kembali ke Photobooth</a>
        </div>
      </div>
    } @else {
      <div class="admin-wrap">
        <header class="admin-header">
          <div>
            <h1>Frame it! — Admin Panel</h1>
            <p>Kelola daftar frame yang dipakai langsung oleh halaman Photobooth</p>
          </div>
          <div class="header-actions">
            <a routerLink="/" class="btn-link">← Buka Photobooth</a>
            <button class="btn-logout" (click)="logout()">Keluar</button>
          </div>
        </header>

        @if (errorMsg()) {
          <div class="alert error">{{ errorMsg() }}</div>
        }
        @if (statusMsg()) {
          <div class="alert ok">{{ statusMsg() }}</div>
        }

        <section class="card">
          <h2>Tambah Frame Warna Baru</h2>
          <form class="add-form" (ngSubmit)="addSolidFrame()">
            <label>
              Nama Frame
              <input type="text" [(ngModel)]="newLabel" name="label" placeholder="Contoh: Pastel Pink" required />
            </label>
            <label>
              Layout
              <select [(ngModel)]="newLayout" name="layout">
                <option [ngValue]="2">2 Foto</option>
                <option [ngValue]="3">3 Foto</option>
              </select>
            </label>
            <label>
              Warna
              <input type="color" [(ngModel)]="newBg" name="bg" />
            </label>
            <label>
              Radius Sudut
              <input type="number" [(ngModel)]="newRadius" name="radius" min="0" max="100" />
            </label>
            <button type="submit" class="btn-primary">Tambah Frame</button>
          </form>
        </section>

        <section class="card">
          <div class="list-head">
            <h2>Daftar Frame ({{ frames().length }})</h2>
            <div class="filters">
              <button [class.active]="filterLayout() === null" (click)="loadFrames(null)">Semua</button>
              <button [class.active]="filterLayout() === 2" (click)="loadFrames(2)">2 Foto</button>
              <button [class.active]="filterLayout() === 3" (click)="loadFrames(3)">3 Foto</button>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Layout</th>
                <th>Tipe</th>
                <th>Warna / Path</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              @for (f of frames(); track f.key) {
                <tr>
                  <td><strong>{{ f.label }}</strong></td>
                  <td>{{ f.layout }} Foto</td>
                  <td><span class="chip">{{ f.type }}</span></td>
                  <td>
                    @if (f.type === 'solid') {
                      <span class="swatch" [style.background]="f.bg"></span> {{ f.bg }}
                    } @else {
                      <code>{{ f.src }}</code>
                    }
                  </td>
                  <td>
                    <button class="btn-del" (click)="removeFrame(f)">Hapus</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </section>
      </div>
    }
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: #eaf6fc; font-family: system-ui, -apple-system, sans-serif; color: #1f3340; }
    .login-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; background: #87ceeb; }
    .login-card { width: min(380px, 100%); background: #fff; border-radius: 20px; padding: 32px 28px; text-align: center; box-shadow: 0 8px 28px rgba(0,0,0,0.12); }
    .login-card h1 { margin: 0 0 6px; font-size: 24px; color: #1f3340; }
    .login-card p { margin: 0 0 20px; font-size: 13.5px; color: #567080; }
    .login-form { display: flex; flex-direction: column; gap: 12px; }
    .login-form input { padding: 11px 14px; border: 1.5px solid #cfe3ee; border-radius: 10px; font-size: 15px; text-align: center; letter-spacing: 3px; }
    .back-link { display: inline-block; margin-top: 18px; font-size: 13px; color: #4a7a93; text-decoration: none; font-weight: 600; }
    .admin-wrap { max-width: 920px; margin: 0 auto; padding: 28px 20px 48px; }
    .admin-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; background: #87ceeb; color: #fff; padding: 22px 26px; border-radius: 18px; margin-bottom: 20px; box-shadow: 0 4px 16px rgba(0,0,0,0.08); }
    .admin-header h1 { margin: 0 0 4px; font-size: 24px; }
    .admin-header p { margin: 0; font-size: 13.5px; opacity: 0.92; }
    .header-actions { display: flex; align-items: center; gap: 10px; }
    .btn-link { background: #fff; color: #366a84; text-decoration: none; padding: 7px 14px; border-radius: 999px; font-weight: 700; font-size: 12.5px; }
    .btn-logout { background: rgba(255,255,255,0.28); color: #fff; border: 1.5px solid rgba(255,255,255,0.6); padding: 6px 14px; border-radius: 999px; font-weight: 700; font-size: 12.5px; cursor: pointer; }
    .card { background: #fff; border-radius: 16px; padding: 20px 24px; margin-bottom: 18px; box-shadow: 0 3px 14px rgba(0,0,0,0.06); }
    .card h2 { margin: 0 0 14px; font-size: 17px; }
    .add-form { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; }
    .add-form label { display: flex; flex-direction: column; gap: 5px; font-size: 12.5px; font-weight: 600; }
    .add-form input[type="text"], .add-form input[type="number"], .add-form select { padding: 8px 10px; border: 1.5px solid #cfe3ee; border-radius: 8px; font-size: 14px; }
    .add-form input[type="color"] { width: 48px; height: 36px; border: 1.5px solid #cfe3ee; border-radius: 8px; padding: 2px; cursor: pointer; }
    .btn-primary { background: #5b8fa8; color: #fff; border: none; border-radius: 8px; padding: 10px 18px; font-weight: 700; cursor: pointer; }
    .btn-primary:hover { background: #4a7a93; }
    .list-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .list-head h2 { margin: 0; }
    .filters { display: flex; gap: 6px; }
    .filters button { background: #eef6fa; border: 1px solid #cce2ee; border-radius: 999px; padding: 5px 12px; font-size: 12.5px; font-weight: 600; cursor: pointer; }
    .filters button.active { background: #5b8fa8; color: #fff; border-color: #5b8fa8; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid #edf3f7; }
    th { font-size: 12px; text-transform: uppercase; color: #647b89; }
    .chip { background: #e6f4fb; color: #366a84; padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 600; }
    .swatch { display: inline-block; width: 14px; height: 14px; border-radius: 4px; border: 1px solid #ccc; vertical-align: middle; margin-right: 6px; }
    .btn-del { background: #ffe7e7; color: #b42318; border: none; border-radius: 6px; padding: 5px 10px; font-weight: 600; cursor: pointer; }
    .btn-del:hover { background: #ffd1d1; }
    .alert { padding: 10px 14px; border-radius: 10px; margin-bottom: 14px; font-size: 13.5px; font-weight: 600; }
    .alert.ok { background: #e3f9ec; color: #067647; }
    .alert.error { background: #ffe7e7; color: #b42318; }
  `],
})
export class AdminComponent implements OnInit {
  private frameService = inject(FrameService);

  isLoggedIn = signal(false);
  pinInput = '';
  loginError = signal('');

  frames = signal<FrameItem[]>([]);
  filterLayout = signal<number | null>(null);
  statusMsg = signal('');
  errorMsg = signal('');

  newLabel = '';
  newLayout = 3;
  newBg = '#ffd1dc';
  newRadius = 14;

  private activePin = '';

  ngOnInit() {
    const saved = sessionStorage.getItem('frameit_admin_pin');
    if (saved) {
      this.activePin = saved;
      this.isLoggedIn.set(true);
      this.loadFrames();
    }
  }

  submitLogin() {
    const pin = this.pinInput.trim();
    if (!pin) return;
    this.loginError.set('');

    this.frameService.verifyPin(pin).subscribe({
      next: () => {
        this.activePin = pin;
        sessionStorage.setItem('frameit_admin_pin', pin);
        this.pinInput = '';
        this.isLoggedIn.set(true);
        this.loadFrames();
      },
      error: (err) => {
        this.loginError.set(
          err?.status === 401
            ? 'PIN salah. Silakan coba lagi.'
            : 'Gagal terhubung ke Express (pastikan node server.js berjalan di port 5000).'
        );
      },
    });
  }

  logout() {
    sessionStorage.removeItem('frameit_admin_pin');
    this.activePin = '';
    this.isLoggedIn.set(false);
    this.frames.set([]);
  }

  loadFrames(layout?: number | null) {
    this.filterLayout.set(layout ?? null);
    this.errorMsg.set('');
    this.frameService.getFrames(this.filterLayout() ?? undefined).subscribe({
      next: (data) => this.frames.set(data),
      error: () =>
        this.errorMsg.set('Gagal terhubung ke Express (pastikan node server.js berjalan di port 5000).'),
    });
  }

  addSolidFrame() {
    if (!this.newLabel.trim()) return;
    const label = this.newLabel.trim();
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const fd = new FormData();
    fd.append('key', `${slug}-${this.newLayout}-${Date.now()}`);
    fd.append('label', label);
    fd.append('layout', String(this.newLayout));
    fd.append('type', 'solid');
    fd.append('bg', this.newBg);
    fd.append('photoBorderRadius', String(this.newRadius));
    fd.append('padding', '18');
    fd.append('gap', '10');

    this.frameService.addFrame(fd, this.activePin).subscribe({
      next: () => {
        this.statusMsg.set(`Frame "${label}" berhasil ditambahkan!`);
        this.newLabel = '';
        this.loadFrames(this.filterLayout());
        setTimeout(() => this.statusMsg.set(''), 3000);
      },
      error: (err) => {
        if (err?.status === 401) {
          this.logout();
          this.loginError.set('Sesi admin tidak valid. Masukkan PIN lagi.');
        } else {
          this.errorMsg.set('Gagal menyimpan frame baru.');
        }
      },
    });
  }

  removeFrame(frame: FrameItem) {
    if (!confirm(`Hapus frame "${frame.label}" (${frame.layout} foto)?`)) return;
    this.frameService.deleteFrame(frame.key, this.activePin).subscribe({
      next: () => {
        this.statusMsg.set(`Frame "${frame.label}" dihapus.`);
        this.loadFrames(this.filterLayout());
        setTimeout(() => this.statusMsg.set(''), 3000);
      },
      error: (err) => {
        if (err?.status === 401) {
          this.logout();
          this.loginError.set('Sesi admin tidak valid. Masukkan PIN lagi.');
        } else {
          this.errorMsg.set('Gagal menghapus frame.');
        }
      },
    });
  }
}
