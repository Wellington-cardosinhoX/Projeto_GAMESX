import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Home } from './home';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    http.expectOne(request => request.url === 'http://localhost:8000/api/products' && request.params.get('sort') === 'recentes').flush({
      data: [{ id: 20, name: 'Novidade real', price: 79.9, category: 'Aventura', coverUrl: '/novidade.jpg' }],
      meta: { current_page: 1, last_page: 1, total: 1 },
    });
    http.expectOne('http://localhost:8000/api/categories').flush([
      {
        id: 1,
        name: 'Luta',
        slug: 'luta',
        imageUrl: 'http://localhost:8000/storage/categories/luta.jpg',
        products_count: 2,
      },
    ]);
    http.expectOne('http://localhost:8000/api/products/popular').flush({ data: [
      ...Array.from({ length: 5 }, (_, index) => ({ id: index + 1, name: `Jogo ${index + 1}`, price: 59.9, category: 'Luta', coverUrl: null, recentSales: 5 - index })),
    ] });
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders recent catalog games with details and a working cart action', () => {
    fixture.detectChanges();
    const acquisition: HTMLElement = fixture.nativeElement.querySelector('.home-acquisition');
    expect(acquisition.textContent).toContain('Novidade real');
    expect(acquisition.textContent).toContain('79,90');
    expect(acquisition.querySelector('a')?.getAttribute('href')).toBe('/jogos/20');
    acquisition.querySelector<HTMLButtonElement>('button')!.click();
    const request = http.expectOne('http://localhost:8000/api/cart/items');
    expect(request.request.body).toEqual({ product_id: 20 });
    request.flush({ data: { itemsCount: 1, items: [] } });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.home-feed__feedback').textContent).toContain('Jogo adicionado');
    expect(fixture.nativeElement.querySelector('.home-newsletter')).toBeNull();
  });

  it('shows real sales and excludes games without confirmed sales from the ranking', () => {
    component.popularProducts.update(products => products.map((product, index) => ({ ...product, recentSales: index === 0 ? 1 : 0 })));
    fixture.detectChanges();
    const ranking: HTMLElement = fixture.nativeElement.querySelector('.home-ranking');
    expect(ranking.querySelectorAll('.home-ranking__item').length).toBe(1);
    expect(ranking.textContent).toContain('1 venda');
    expect(ranking.querySelector('a')?.getAttribute('href')).toBe('/jogos/1');
    component.popularProducts.set([]);
    fixture.detectChanges();
    expect(ranking.textContent).toContain('Ainda não há vendas confirmadas');
  });

  it('retries failed acquisitions independently and handles an empty catalog', () => {
    component.loadRecent();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.home-acquisitions').textContent).toContain('Carregando');
    http.expectOne(request => request.url.endsWith('/products')).flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    const retry: HTMLButtonElement = fixture.nativeElement.querySelector('.home-acquisitions [role="alert"] button');
    retry.click();
    http.expectOne(request => request.url.endsWith('/products')).flush({ data: [], meta: { current_page: 1, last_page: 1, total: 0 } });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.home-acquisitions').textContent).toContain('Nenhum jogo disponível');
    expect(component.bestSellers().length).toBe(3);
  });

  afterEach(() => { fixture.destroy(); vi.useRealTimers(); http.verify(); });

  it('links the category and its real product count to the filtered catalog', () => {
    fixture.detectChanges();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('.home-category');
    expect(link.getAttribute('href')).toBe('/categorias?categoria=luta');
    expect(link.textContent).toContain('Luta');
    expect(link.querySelector<HTMLImageElement>('.home-category__image')?.src).toBe(
      'http://localhost:8000/storage/categories/luta.jpg',
    );
    expect(link.textContent).toContain('2 TÍTULOS DISPONÍVEIS');
  });

  it('shows a retry action when the categories request fails', () => {
    component.loadCategories();
    http.expectOne('http://localhost:8000/api/categories').flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.home-categories [role="alert"]').textContent).toContain('Tentar novamente');
  });

  it('renders real games and navigates between groups of four', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.home-product').length).toBe(4);
    expect(component.visiblePopular()[0].name).toBe('Jogo 1');
    component.nextPopular();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.home-product').length).toBe(1);
    expect(component.visiblePopular()[0].name).toBe('Jogo 5');
    expect(component.hasNextPopular()).toBe(false);
    component.nextPopular();
    expect(component.popularPage()).toBe(1);
    component.previousPopular();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.home-products').classList.contains('home-products--previous')).toBe(true);
    expect(component.visiblePopular()[0].name).toBe('Jogo 1');
  });

  it('handles loading failures independently from categories', () => {
    component.loadPopular();
    http.expectOne('http://localhost:8000/api/products/popular').flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(component.popularError()).toBe(true);
    expect(fixture.nativeElement.querySelector('.home-trending [role="alert"]').textContent).toContain('Tentar novamente');
    expect(component.categories().length).toBe(1);
  });

  it('rotates only games with covers and pauses the banner', () => {
    vi.useFakeTimers();
    component.popularProducts.update(products => products.map((product, index) => ({ ...product, coverUrl: index < 2 ? `/cover-${index}.jpg` : null })));
    fixture.detectChanges();
    expect(component.heroProducts().length).toBe(2);
    expect(component.heroProduct()?.name).toBe('Jogo 1');
    vi.advanceTimersByTime(6000);
    fixture.detectChanges();
    expect(component.heroProduct()?.name).toBe('Jogo 2');
    component.heroPaused.set(true);
    fixture.detectChanges();
    vi.advanceTimersByTime(12000);
    expect(component.heroProduct()?.name).toBe('Jogo 2');
    component.previousHero();
    expect(component.heroProduct()?.name).toBe('Jogo 1');
  });

  it('supports manual navigation and safely handles an empty banner', () => {
    component.nextHero();
    component.previousHero();
    expect(component.heroIndex()).toBe(0);
    expect(component.heroProduct()).toBeNull();
    component.popularProducts.update(products => products.map(product => ({ ...product, coverUrl: '/cover.jpg' })));
    component.previousHero();
    expect(component.heroIndex()).toBe(4);
    component.nextHero();
    expect(component.heroIndex()).toBe(0);
  });
});
