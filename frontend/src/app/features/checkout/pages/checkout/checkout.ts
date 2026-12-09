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
    const digits = (event.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 19);
    const formatted = digits.match(/.{1,4}/g)?.join(' ') ?? '';
    this.paymentForm.controls.cardNumber.setValue(formatted);
  }

  formatExpiry(event: Event) {
    const digits = (event.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 4);
    this.paymentForm.controls.expiry.setValue(
      digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits,
    );
  }

  formatCvv(event: Event) {
    const input = event.target as HTMLInputElement;
    const maxLength = this.cardBrand() === 'American Express' ? 4 : 3;
    const digits = input.value.replace(/\D/g, '').slice(0, maxLength);
    this.paymentForm.controls.cvv.setValue(digits);
  }

  cardBrand(): string {
    const number = this.paymentForm.controls.cardNumber.value.replace(/\D/g, '');
    if (/^4/.test(number)) return 'Visa';
    if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(number)) return 'Mastercard';
    if (/^3[47]/.test(number)) return 'American Express';
    if (/^(4011|4312|4389|4514|4576|5041|5067|5090|6277|6362|6363)/.test(number)) return 'Elo';
    return '';
  }

  cardNumberIsValid(): boolean {
    const number = this.paymentForm.controls.cardNumber.value.replace(/\D/g, '');
    const brand = this.cardBrand();
    const validLength = brand === 'American Express' ? number.length === 15 : number.length === 16;
    if (!validLength) return false;

    let sum = 0;
    let doubleDigit = false;
    for (let index = number.length - 1; index >= 0; index--) {
      let digit = Number(number[index]);
      if (doubleDigit) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }
      sum += digit;
      doubleDigit = !doubleDigit;
    }

    return sum % 10 === 0;
  }

  expiryIsValid(): boolean {
    const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(this.paymentForm.controls.expiry.value);
    if (!match) return false;

    const month = Number(match[1]);
    const year = 2000 + Number(match[2]);
    const now = new Date();
    return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);
  }

  cvvIsValid(): boolean {
    const cvv = this.paymentForm.controls.cvv.value;
    return this.cardBrand() === 'American Express' ? /^\d{4}$/.test(cvv) : /^\d{3}$/.test(cvv);
  }

  cardholderIsValid(): boolean {
    return /^[\p{L}][\p{L} .'-]{1,48}[\p{L}]$/u.test(this.paymentForm.controls.cardName.value.trim());
  }

  cardFieldError(field: 'cardName' | 'cardNumber' | 'expiry' | 'cvv'): string {
    const control = this.paymentForm.controls[field];
    if (!control.touched) return '';

    if (field === 'cardName' && !this.cardholderIsValid()) return 'Informe o nome como aparece no cartão.';
    if (field === 'cardNumber' && !this.cardNumberIsValid()) return 'Confira o número do cartão.';
    if (field === 'expiry' && !this.expiryIsValid()) return 'Informe uma validade futura no formato MM/AA.';
    if (field === 'cvv' && !this.cvvIsValid()) {
      return this.cardBrand() === 'American Express' ? 'O código de segurança deve ter 4 dígitos.' : 'O código de segurança deve ter 3 dígitos.';
    }

    return '';
  }

  paymentIsValidForTemplate(): boolean {
    return this.paymentIsValid();
  }

  private paymentIsValid(): boolean {
    if (this.selectedMethod() !== 'credit') return true;
    const values = this.paymentForm.getRawValue();
    return (
      this.cardholderIsValid() &&
      this.cardNumberIsValid() &&
      this.expiryIsValid() &&
      this.cvvIsValid()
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
