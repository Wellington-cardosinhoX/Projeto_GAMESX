import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

export interface OrderItem {
  id: number;
  productId: number | null;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  coverUrl: string | null;
}

export interface PurchaseOrder {
  id: number;
  status: string;
  total: number;
  payment: {
    method: string | null;
    transactionId: string | null;
  };
  createdAt: string;
  updatedAt: string;
  itemsCount: number;
  items: OrderItem[];
}

export interface OrderPage {
  data: PurchaseOrder[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

@Injectable({ providedIn: 'root' })
export class OrderService {
  private http = inject(HttpClient);
  private api = 'http://localhost:8000/api/orders';

  list(page = 1) {
    return this.http.get<OrderPage>(this.api, { params: { page } });
  }
}
