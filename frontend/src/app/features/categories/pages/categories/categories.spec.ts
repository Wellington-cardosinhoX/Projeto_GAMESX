import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Category } from './categories';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

describe('Category', () => {
  let component: Category;
  let fixture: ComponentFixture<Category>;
  let http: HttpTestingController;
  const params = new BehaviorSubject(convertToParamMap({ categoria: 'luta' }));

  beforeEach(async () => {
    params.next(convertToParamMap({ categoria: 'luta' }));
    await TestBed.configureTestingModule({
      imports: [Category],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: params.asObservable() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Category);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    http
      .expectOne('http://localhost:8000/api/categories')
      .flush([{ id: 1, name: 'Luta', slug: 'luta', products_count: 1 }]);
    http
      .expectOne(
        (req) =>
          req.url.endsWith('/products') &&
          req.params.get('category') === 'luta' &&
          req.params.get('sort') === 'recentes',
      )
      .flush({
        data: [
          {
            id: 1,
            name: 'Jogo de luta',
            price: 50,
            category: 'Luta',
            categoryId: 1,
            coverUrl: null,
          },
        ],
        meta: { current_page: 1, last_page: 1, total: 1 },
      });
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  afterEach(() => http.verify());

  it('loads the category from the URL and renders matching products', () => {
    fixture.detectChanges();
    expect(component.selected()).toBe('luta');
    expect(fixture.nativeElement.querySelector('.catalog-product').textContent).toContain(
      'Jogo de luta',
    );
    expect(component.total()).toBe(1);
  });

  it('reloads products when the URL filter is cleared', () => {
    params.next(convertToParamMap({}));
    http
      .expectOne(
        (req) =>
          req.url.endsWith('/products') &&
          !req.params.has('category') &&
          req.params.get('sort') === 'recentes',
      )
      .flush({ data: [], meta: { current_page: 1, last_page: 1, total: 0 } });
    fixture.detectChanges();
    expect(component.selected()).toBe('');
    expect(component.products()).toEqual([]);
  });

  it('loads search, recommendation and price filters from the URL', () => {
    params.next(convertToParamMap({ busca: 'quest', ordem: 'menor-preco', precoMax: '100' }));
    http
      .expectOne(
        (req) =>
          req.url.endsWith('/products') &&
          req.params.get('search') === 'quest' &&
          req.params.get('sort') === 'menor-preco' &&
          req.params.get('max_price') === '100',
      )
      .flush({ data: [], meta: { current_page: 1, last_page: 1, total: 0 } });
    fixture.detectChanges();

    expect(component.search()).toBe('quest');
    expect(component.sort()).toBe('menor-preco');
    expect(component.maxPrice()).toBe(100);
    expect(fixture.nativeElement.querySelector('.catalog-active-filter').textContent).toContain(
      'Busca: “quest”',
    );
  });
});
