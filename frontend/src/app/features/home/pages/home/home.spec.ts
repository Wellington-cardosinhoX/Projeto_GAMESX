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
