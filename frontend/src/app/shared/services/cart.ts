import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { tap } from 'rxjs';
import { PurchaseOrder } from './order';

export type PaymentMethod = 'credit' | 'pix' | 'boleto';

export interface CheckoutPaymentPayload {
  method: PaymentMethod;
  card_last_four?: string;
}

export interface CheckoutPaymentResult {
  status: 'aprovado' | 'pendente';
  transactionId: string;
  message: string;
}

export interface CheckoutResponse {
  data: PurchaseOrder;
  message: string;
  payment: CheckoutPaymentResult;
}

export interface CartItem {
  id: number;
  productId: number | null;
  name: string;
  category: string;
  unitPrice: number;
  coverUrl: string | null;
  available: boolean;
}

export interface ShoppingCart {
  id: number | null;
  itemsCount: number;
  subtotal: number;
  discount: number;
  total: number;
  coupon: { code: string; type: string; value: number } | null;
  items: CartItem[];
}

const EMPTY_CART: ShoppingCart = {
  id: null,
  itemsCount: 0,
  subtotal: 0,
  discount: 0,
  total: 0,
  coupon: null,
  items: [],
};

@Injectable({ providedIn: 'root' })
export class CartService {
  private http = inject(HttpClient);
  private api = 'http://localhost:8000/api';

  cart = signal<ShoppingCart>(EMPTY_CART);
  itemsCount = computed(() => this.cart().itemsCount);

  load() {
    return this.http
      .get<{ data: ShoppingCart }>(`${this.api}/cart`)
      .pipe(tap((response) => this.cart.set(response.data)));
  }

  add(productId: number) {
    return this.http
      .post<{ data: ShoppingCart }>(`${this.api}/cart/items`, {
        product_id: productId,
      })
      .pipe(tap((response) => this.cart.set(response.data)));
  }

  remove(itemId: number) {
    return this.http
      .delete<{ data: ShoppingCart }>(`${this.api}/cart/items/${itemId}`)
      .pipe(tap((response) => this.cart.set(response.data)));
  }

  clear() {
    return this.http.delete<{ message: string }>(`${this.api}/cart`).pipe(tap(() => this.reset()));
  }

  applyCoupon(code: string) {
    return this.http
      .post<{ data: ShoppingCart }>(`${this.api}/cart/coupon`, { code })
      .pipe(tap((response) => this.cart.set(response.data)));
  }

  removeCoupon() {
    return this.http
      .delete<{ data: ShoppingCart }>(`${this.api}/cart/coupon`)
      .pipe(tap((response) => this.cart.set(response.data)));
  }

  checkout(payment: CheckoutPaymentPayload) {
    return this.http
      .post<CheckoutResponse>(`${this.api}/checkout`, { payment })
      .pipe(tap(() => this.reset()));
  }

  reset() {
    this.cart.set(EMPTY_CART);
  }
}
