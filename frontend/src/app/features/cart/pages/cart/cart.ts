import { CurrencyPipe, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

registerLocaleData(localePt, 'pt-BR');

type CartPreviewItem = {
  id: number;
  name: string;
  category: string;
  price: number;
  quantity: number;
  coverUrl: string | null;
};

@Component({
  selector: 'app-cart',
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './cart.html',
  styleUrl: './cart.css',
})
export class Cart {
  readonly previewItems: CartPreviewItem[] = [
    {
      id: 1,
      name: 'Grand Theft Auto VI',
      category: 'Ação e aventura',
      price: 249.9,
      quantity: 1,
      coverUrl: '/assets/img/gta6.jpg',
    },
    {
      id: 2,
      name: 'Cyber Quest',
      category: 'RPG',
      price: 99.9,
      quantity: 1,
      coverUrl: null,
    },
  ];

  readonly subtotal = 349.8;
  readonly total = 349.8;
}
