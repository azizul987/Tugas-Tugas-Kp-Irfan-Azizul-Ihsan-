import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';

export interface FrameItem {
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
  photoAreas?: { x: number; y: number; w: number; h: number }[];
}

@Injectable({ providedIn: 'root' })
export class FrameService {
  private http = inject(HttpClient);
  private baseUrl = 'http://localhost:5000/api';

  verifyPin(pin: string) {
    return this.http.post<{ ok: boolean }>(`${this.baseUrl}/admin/login`, { pin });
  }

  getFrames(layout?: number) {
    const url = layout ? `${this.baseUrl}/frames?layout=${layout}` : `${this.baseUrl}/frames`;
    return this.http.get<FrameItem[]>(url);
  }

  addFrame(formData: FormData, pin: string) {
    const headers = new HttpHeaders({ 'x-admin-pin': pin });
    return this.http.post<FrameItem>(`${this.baseUrl}/frames`, formData, { headers });
  }

  deleteFrame(key: string, pin: string) {
    const headers = new HttpHeaders({ 'x-admin-pin': pin });
    return this.http.delete(`${this.baseUrl}/frames/${key}`, { headers });
  }
}
