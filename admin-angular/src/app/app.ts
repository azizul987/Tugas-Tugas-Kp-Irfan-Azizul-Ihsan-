import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FrameItem, FrameService } from './services/frame.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  private frameService = inject(FrameService);

  frames = signal<FrameItem[]>([]);
  filterLayout = signal<number | null>(null);
  statusMsg = signal('');
  errorMsg = signal('');

  newLabel = '';
  newLayout = 3;
  newBg = '#ffd1dc';
  newRadius = 14;

  ngOnInit() {
    this.loadFrames();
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

    this.frameService.addFrame(fd).subscribe({
      next: () => {
        this.statusMsg.set(`Frame "${label}" berhasil ditambahkan!`);
        this.newLabel = '';
        this.loadFrames(this.filterLayout());
        setTimeout(() => this.statusMsg.set(''), 3000);
      },
      error: () => this.errorMsg.set('Gagal menyimpan frame baru.'),
    });
  }

  removeFrame(frame: FrameItem) {
    if (!confirm(`Hapus frame "${frame.label}" (${frame.layout} foto)?`)) return;
    this.frameService.deleteFrame(frame.key).subscribe({
      next: () => {
        this.statusMsg.set(`Frame "${frame.label}" dihapus.`);
        this.loadFrames(this.filterLayout());
        setTimeout(() => this.statusMsg.set(''), 3000);
      },
      error: () => this.errorMsg.set('Gagal menghapus frame.'),
    });
  }
}
