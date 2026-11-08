import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Auth } from '../../../../core/services/auth';
import { Checkout } from './checkout';

describe('Checkout', () => {
  let fixture: ComponentFixture<Checkout>;
  let component: Checkout;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Checkout],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    const auth = TestBed.inject(Auth);
    auth.token.set('token');
    auth.user.set({ id: 1, name: 'Ana Silva', email: 'ana@gamesx.com', role: 'customer' });
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

    fixture = TestBed.createComponent(Checkout);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('http://localhost:8000/api/cart').flush({
      data: {
        id: 1,
        itemsCount: 1,
        subtotal: 149.9,
        discount: 0,
        total: 149.9,
        coupon: null,
        items: [
          {
            id: 4,
            productId: 7,
            name: 'Cyber Quest',
            category: 'RPG',
            unitPrice: 149.9,
            coverUrl: null,
            available: true,
          },
        ],
      },
    });
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('validates identification and moves through the three checkout steps', () => {
    component.nextFromIdentification();
    expect(component.step()).toBe(1);

    component.identificationForm.patchValue({
      name: 'Ana Silva',
      email: 'ana@gamesx.com',
      cpf: '123.456.789-00',
    });
    component.nextFromIdentification();
    expect(component.step()).toBe(2);

    component.setPaymentMethod('pix');
    component.nextFromPayment();
    fixture.detectChanges();

    expect(component.step()).toBe(3);
    expect(fixture.nativeElement.querySelectorAll('.checkout-progress li')).toHaveLength(3);
    expect(fixture.nativeElement.querySelector('.checkout-review').textContent).toContain('PIX');
    expect(fixture.nativeElement.querySelector('.checkout-summary').textContent).toContain(
      'Cyber Quest',
    );
  });

  it('finishes the simulated purchase only from the confirmation flow', () => {
    vi.useFakeTimers();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    component.paymentForm.patchValue({ cardNumber: '4242 4242 4242 4242' });
    component.step.set(3);
    component.finishPurchase();
    const request = http.expectOne('http://localhost:8000/api/checkout');
    expect(request.request.body).toEqual({
      payment: { method: 'credit', card_last_four: '4242' },
    });
    request.flush({
      message: 'Compra concluída com sucesso.',
      data: {
        id: 20,
        status: 'pago',
        total: 149.9,
        payment: { method: 'credit', transactionId: 'FAKE-ABCDEFGHIJKL' },
        createdAt: '2026-11-08T12:00:00-03:00',
        updatedAt: '2026-11-08T12:00:00-03:00',
        itemsCount: 1,
        items: [],
      },
      payment: {
        status: 'aprovado',
        transactionId: 'FAKE-ABCDEFGHIJKL',
        message: 'Pagamento aprovado com sucesso.',
      },
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.checkout-completion').textContent).toContain(
      'Compra concluída com sucesso',
    );
    expect(navigate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2800);
    expect(navigate).toHaveBeenCalledWith(['/pedidos'], {
      state: { checkoutSuccess: true, checkoutPending: false },
    });
  });
});
