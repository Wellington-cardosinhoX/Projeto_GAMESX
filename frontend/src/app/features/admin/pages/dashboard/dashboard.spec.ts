import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Dashboard } from './dashboard';
import { Product } from '../../../../shared/models/product.model';

describe('Dashboard', () => {
  let component: Dashboard;
  let http: HttpTestingController;
  const api = 'http://localhost:8000/api/admin';
  const product = (id: number, status: 'ativo' | 'inativo'): Product => ({
    id, status, name: `Jogo ${id}`, sku: `GM-${id}`, description: null,
    price: 99, category: 'Aventura', categoryId: 1, coverUrl: null,
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    component = TestBed.createComponent(Dashboard).componentInstance;
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('counts products across all pages and computes category distribution', () => {
    component.ngOnInit();
    http.expectOne(`${api}/products?page=1`).flush({
      data: [product(2, 'ativo')], meta: { current_page: 1, last_page: 2, total: 2 },
    });
    expect(component.carregando()).toBe(true);
    http.expectOne(`${api}/products?page=2`).flush({
      data: [product(1, 'inativo')], meta: { current_page: 2, last_page: 2, total: 2 },
    });
    http.expectOne(`${api}/categories`).flush([{ id: 1, name: 'Aventura' }]);
    expect(component.produtos().length).toBe(2);
    expect(component.ativos()).toBe(1);
    expect(component.inativos()).toBe(1);
    expect(component.percentualAtivo()).toBe(50);
    expect(component.semImagem()).toBe(2);
    expect(component.distribuicao()[0].percentual).toBe(100);
    expect(component.recentes()[0].id).toBe(2);
    expect(component.carregando()).toBe(false);
  });

  it('handles an empty catalog without invalid percentages', () => {
    component.ngOnInit();
    http.expectOne(`${api}/products?page=1`).flush({ data: [] });
    http.expectOne(`${api}/categories`).flush([{ id: 1, name: 'Aventura' }]);
    expect(component.percentualAtivo()).toBe(0);
    expect(component.distribuicao()[0].percentual).toBe(0);
    expect(component.recentes()).toEqual([]);
  });

  it('shows an error and allows retrying after a failed request', () => {
    component.ngOnInit();
    http.expectOne(`${api}/categories`).flush([]);
    http.expectOne(`${api}/products?page=1`).flush({}, { status: 500, statusText: 'Error' });
    expect(component.erro()).toBeTruthy();
    expect(component.carregando()).toBe(false);
    component.carregar();
    http.expectOne(`${api}/categories`).flush([]);
    http.expectOne(`${api}/products?page=1`).flush({ data: [] });
    expect(component.erro()).toBe('');
    expect(component.atualizadoEm()).not.toBeNull();
  });
});