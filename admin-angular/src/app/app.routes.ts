import { Routes } from '@angular/router';
import { BoothComponent } from './pages/booth/booth';
import { AdminComponent } from './pages/admin/admin';

export const routes: Routes = [
  { path: '', component: BoothComponent },
  { path: 'admin', component: AdminComponent },
  { path: '**', redirectTo: '' },
];
