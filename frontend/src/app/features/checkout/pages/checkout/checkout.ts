import { CurrencyPipe, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Auth } from '../../../../core/services/auth';
import {
  CartService,
  CheckoutPaymentPayload,
  CheckoutPaymentResult,
  PaymentMethod,
} from '../../../../shared/services/cart';

registerLocaleData(localePt, 'pt-BR');

type CheckoutStep = 1 | 2 | 3;
@Component({
  selector: 'app-checkout',
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink],
  templateUrl: './checkout.html',
  styleUrl: './checkout.css',
})
export class Checkout implements OnInit, OnDestroy {
  readonly cartService = inject(CartService);
  readonly auth = inject(Auth);
  private fb = inject(FormBuilder);
  private router = inject(Router);

  step = signal<CheckoutStep>(1);
  loading = signal(true);
  loadError = signal('');
  submitting = signal(false);
  submitError = signal('');
  checkoutResult = signal<CheckoutPaymentResult | null>(null);
  private redirectTimeout: ReturnType<typeof setTimeout> | null = null;

  identificationForm = this.fb.nonNullable.group({
    name: [this.auth.user()?.name ?? '', [Validators.required, Validators.maxLength(100)]],
    email: [
      this.auth.user()?.email ?? '',
      [Validators.required, Validators.email, Validators.maxLength(150)],
    ],
    cpf: ['', [Validators.required, Validators.pattern(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/)]],
  });

  paymentForm = this.fb.nonNullable.group({
    method: ['credit' as PaymentMethod, Validators.required],
    cardName: [''],
    cardNumber: [''],
    expiry: [''],
    cvv: [''],
    installments: ['1'],
  });

  selectedMethod = signal<PaymentMethod>('credit');

  paymentLabel(): string {
    const method = this.selectedMethod();
    if (method === 'pix') return 'PIX';
    if (method === 'boleto') return 'Boleto bancário';
    const digits = this.paymentForm.controls.cardNumber.value.replace(/\D/g, '');
    return digits.length === 16 ? `Cartão final ${digits.slice(-4)}` : 'Cartão de crédito';
  }

  ngOnInit() {
    this.loadCart();
  }

  ngOnDestroy() {
    this.clearRedirectTimeout();
  }

  loadCart() {
    this.loading.set(true);
    this.loadError.set('');
    this.cartService
      .load()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        error: () => this.loadError.set('Não foi possível carregar o resumo da compra.'),
      });
  }

  setPaymentMethod(method: PaymentMethod) {
    this.selectedMethod.set(method);
    this.paymentForm.controls.method.setValue(method);
    this.submitError.set('');
  }

  nextFromIdentification() {
    this.identificationForm.markAllAsTouched();
    if (this.identificationForm.invalid) return;
    this.step.set(2);
    this.scrollToTop();
  }

  nextFromPayment() {
    if (!this.paymentIsValid()) {
      this.paymentForm.markAllAsTouched();
      return;
    }
    this.step.set(3);
    this.scrollToTop();
  }

  previousStep() {
    if (this.step() === 1) {
      this.router.navigate(['/carrinho']);
      return;
    }
    this.step.update((current) => (current - 1) as CheckoutStep);
    this.scrollToTop();
  }

  edit(step: 1 | 2) {
    this.step.set(step);
    this.scrollToTop();
  }

  finishPurchase() {
    if (this.step() !== 3 || this.submitting() || this.cartService.itemsCount() === 0) return;
    this.submitting.set(true);
    this.submitError.set('');
    this.cartService
      .checkout(this.paymentPayload())
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (response) => {
          this.checkoutResult.set(response.payment);
          this.scrollToTop();
          this.redirectTimeout = setTimeout(() => this.goToOrders(), 2800);
        },
        error: (error) => this.submitError.set(this.apiMessage(error)),
      });
  }

  goToOrders() {
    const payment = this.checkoutResult();
    this.clearRedirectTimeout();
    this.router.navigate(['/pedidos'], {
      state: {
        checkoutSuccess: payment?.status === 'aprovado',
        checkoutPending: payment?.status === 'pendente',
      },
    });
  }

  formatCpf(event: Event) {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 11);
    const formatted = digits
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1-$2');
    this.identificationForm.controls.cpf.setValue(formatted);
  }

  formatCardNumber(event: Event) {
    const digits = (event.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 16);
    this.paymentForm.controls.cardNumber.setValue(digits.replace(/(\d{4})(?=\d)/g, '$1 '));
  }

  formatExpiry(event: Event) {
    const digits = (event.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 4);
    this.paymentForm.controls.expiry.setValue(
      digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits,
    );
  }

  paymentIsValidForTemplate(): boolean {
    return this.paymentIsValid();
  }

  private paymentIsValid(): boolean {
    if (this.selectedMethod() !== 'credit') return true;
    const values = this.paymentForm.getRawValue();
    return (
      values.cardName.trim().length >= 3 &&
      /^\d{4} \d{4} \d{4} \d{4}$/.test(values.cardNumber) &&
      /^(0[1-9]|1[0-2])\/\d{2}$/.test(values.expiry) &&
      /^\d{3,4}$/.test(values.cvv)
    );
  }

  private paymentPayload(): CheckoutPaymentPayload {
    const method = this.selectedMethod();
    const cardNumber = this.paymentForm.controls.cardNumber.value.replace(/\D/g, '');

    return {
      method,
      ...(method === 'credit' ? { card_last_four: cardNumber.slice(-4) } : {}),
    };
  }

  private clearRedirectTimeout() {
    if (this.redirectTimeout === null) return;
    clearTimeout(this.redirectTimeout);
    this.redirectTimeout = null;
  }

  private scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private apiMessage(error: any): string {
    const validation = error?.error?.errors;
    const firstValidation = validation ? Object.values(validation).flat()[0] : null;
    return String(
      firstValidation ?? error?.error?.message ?? 'Não foi possível concluir a compra.',
    );
  }
}
