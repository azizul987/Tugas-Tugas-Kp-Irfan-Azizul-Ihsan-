import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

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
}

@Injectable({ providedIn: 'root' })
export class FrameService {
  private http = inject(HttpClient);
  private api = 'http://localhost:5000/api/frames';

  getFrames(layout?: number) {
    return this.http.get<FrameItem[]>(layout ? `${this.api}?layout=${layout}` : this.api);
  }

  addFrame(formData: FormData) {
    return this.http.post<FrameItem>(this.api, formData);
  }

  deleteFrame(key: string) {
    return this.http.delete(`${this.api}/${key}`);
  }
}
