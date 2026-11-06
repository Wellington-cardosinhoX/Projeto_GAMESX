import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Orders } from './orders';

describe('Orders', () => {
  let fixture: ComponentFixture<Orders>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Orders],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Orders);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  it('renders the customer order history and product details', async () => {
    http.expectOne((request) => request.url.endsWith('/api/orders') && request.params.get('page') === '1').flush({
      data: [
        {
          id: 42,
          status: 'enviado',
          total: 149.9,
          createdAt: '2026-11-05T14:30:00-03:00',
          updatedAt: '2026-11-06T09:00:00-03:00',
          itemsCount: 1,
          items: [
            {
              id: 7,
              productId: 3,
              name: 'Cyber Quest',
              unitPrice: 149.9,
              quantity: 1,
              lineTotal: 149.9,
              coverUrl: 'http://localhost:8000/storage/products/cyber-quest.jpg',
            },
          ],
        },
      ],
      meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
    });
    await fixture.whenStable();
    fixture.detectChanges();

    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('.order__identity')?.textContent).toContain('GX-000042');
    expect(page.querySelector('.order-status')?.textContent).toContain('Disponível na conta');
    expect(page.querySelectorAll('.order-progress li')).toHaveLength(2);
    expect(page.querySelector('.order-progress')?.textContent).not.toContain('Em trânsito');
    expect(page.querySelector('.order-progress')?.textContent).not.toContain('Entregue');
    expect(page.querySelector('.order-product__info')?.textContent).toContain('Cyber Quest');
    expect(page.querySelector<HTMLImageElement>('.order-product__cover img')?.src).toBe(
      'http://localhost:8000/storage/products/cyber-quest.jpg',
    );
  });

  it('shows the catalog action when the customer has no orders', async () => {
    http.expectOne((request) => request.url.endsWith('/api/orders')).flush({
      data: [],
      meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 },
    });
    await fixture.whenStable();
    fixture.detectChanges();

    const empty: HTMLElement = fixture.nativeElement.querySelector('.orders-empty');
    expect(empty.textContent).toContain('Você ainda não fez nenhum pedido');
    expect(empty.querySelector('a')?.getAttribute('href')).toBe('/categorias');
  });

  it('offers a retry action when loading fails', async () => {
    http.expectOne((request) => request.url.endsWith('/api/orders')).flush(
      {},
      { status: 500, statusText: 'Error' },
    );
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Tentar novamente',
    );
  });
});
