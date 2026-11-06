import { CurrencyPipe, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { CartItem, CartService } from '../../../../shared/services/cart';

registerLocaleData(localePt, 'pt-BR');

@Component({
  selector: 'app-cart',
  imports: [CurrencyPipe, FormsModule, RouterLink],
  templateUrl: './cart.html',
  styleUrl: './cart.css',
})
export class Cart implements OnInit {
  readonly cartService = inject(CartService);
  private router = inject(Router);
  loading = signal(true);
  error = signal('');
  busyItemId = signal<number | null>(null);
  clearing = signal(false);
  checkingOut = signal(false);
  couponBusy = signal(false);
  couponCode = '';
  couponMessage = signal('');

  ngOnInit() {
    this.load();
  }

  load() {
    this.loading.set(true);
    this.error.set('');
    this.cartService
      .load()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        error: () => this.error.set('Não foi possível carregar seu carrinho. Tente novamente.'),
      });
  }

  remove(item: CartItem) {
    if (this.busyItemId() !== null) return;
    this.busyItemId.set(item.id);
    this.error.set('');
    this.cartService
      .remove(item.id)
      .pipe(finalize(() => this.busyItemId.set(null)))
      .subscribe({ error: (error) => this.error.set(this.apiMessage(error)) });
  }

  clear() {
    if (this.clearing() || this.cartService.itemsCount() === 0) return;
    this.clearing.set(true);
    this.error.set('');
    this.cartService
      .clear()
      .pipe(finalize(() => this.clearing.set(false)))
      .subscribe({ error: (error) => this.error.set(this.apiMessage(error)) });
  }

  applyCoupon() {
    const code = this.couponCode.trim();
    if (!code || this.couponBusy()) {
      this.couponMessage.set('Digite um código de cupom.');
      return;
    }

    this.couponBusy.set(true);
    this.couponMessage.set('');
    this.cartService
      .applyCoupon(code)
      .pipe(finalize(() => this.couponBusy.set(false)))
      .subscribe({
        next: () => {
          this.couponCode = '';
          this.couponMessage.set('Cupom aplicado com sucesso.');
        },
        error: (error) => this.couponMessage.set(this.apiMessage(error)),
      });
  }

  removeCoupon() {
    if (this.couponBusy()) return;
    this.couponBusy.set(true);
    this.couponMessage.set('');
    this.cartService
      .removeCoupon()
      .pipe(finalize(() => this.couponBusy.set(false)))
      .subscribe({
        next: () => this.couponMessage.set('Cupom removido.'),
        error: (error) => this.couponMessage.set(this.apiMessage(error)),
      });
  }

  checkout() {
    if (this.checkingOut() || this.cartService.itemsCount() === 0) return;
    this.checkingOut.set(true);
    this.error.set('');
    this.cartService
      .checkout()
      .pipe(finalize(() => this.checkingOut.set(false)))
      .subscribe({
        next: () => this.router.navigate(['/pedidos'], { state: { checkoutSuccess: true } }),
        error: (error) => this.error.set(this.apiMessage(error)),
      });
  }

  private apiMessage(error: any): string {
    const validation = error?.error?.errors;
    const firstValidation = validation ? Object.values(validation).flat()[0] : null;
    return String(
      firstValidation ??
        error?.error?.message ??
        'Não foi possível concluir a ação. Tente novamente.',
    );
  }
}
