import { Component, OnInit } from '@angular/core';

export interface FeatureItem{
    readonly id: string;
    readonly iconClass: string;
    readonly title: string;
    readonly description: string;
}
@Component({
    selector: 'app-home',
    templateUrl: './home.component.html',
    styleUrls: ['./home.component.scss']
})

export class HomeComponent implements OnInit {
    readonly features: readonly FeatureItem[] = [
        {
            id: 'equipment',
            iconClass: 'bi bi-activity text-danger',
            title: 'Alat Lengkap',
            description: 'Standar Internasional untuk mendukung latihan beban & cardio.'
        },
        {
            id: 'pricing',
            iconClass: 'bi bi-tags text-danger',
            title: 'Harga Terjangkau',
            description: 'Mulai dari Rp150 ribu'
        },
        {
            id:'Location',
            iconClass: 'bi bi-geo-alt text-danger',
            title: 'Lokasi Strategis',
            description: 'Pusat kota, mudah dijangkau kendaraan dan transportasi umum.'
        }
    ];
    trackByFeatureId(_index:number, item: FeatureItem): string{
        return item.id;
    }
    constructor() { }

    ngOnInit(): void {
    }

}
