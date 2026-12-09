import { Component, DestroyRef, LOCALE_ID, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  BehaviorSubject,
  catchError,
  combineLatest,
  finalize,
  map,
  of,
  switchMap,
  tap,
} from 'rxjs';
import { CatalogCategory, CatalogService, CatalogSort } from '../../../../shared/services/catalog';
import { Product } from '../../../../shared/models/product.model';
import { CartService } from '../../../../shared/services/cart';

registerLocaleData(localePt, 'pt-BR');

@Component({
  imports: [RouterLink, CurrencyPipe],
  providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }],
  selector: 'app-categories',
  styleUrl: './categories.css',
  templateUrl: './categories.html',
})
export class Category {
  private catalog = inject(CatalogService);
  private cart = inject(CartService);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);
  private refresh = new BehaviorSubject(0);
  categories = signal<CatalogCategory[]>([]);
  products = signal<Product[]>([]);
  selected = signal('');
  search = signal('');
  sort = signal<CatalogSort>('recentes');
  maxPrice = signal<number | null>(null);
  loading = signal(true);
  error = signal('');
  categoriesError = signal(false);
  total = signal(0);
  page = signal(1);
  lastPage = signal(1);
  addingProductId = signal<number | null>(null);
  cartFeedback = signal('');
  title = computed(() => {
    if (this.search()) return `Resultados para “${this.search()}”`;
    return (
      this.categories().find((category) => category.slug === this.selected())?.name ??
      (this.selected() ? 'Categoria' : 'Todos os produtos')
    );
  });
  hasDiscoveryFilter = computed(
    () => !!this.search() || this.sort() !== 'recentes' || this.maxPrice() !== null,
  );
  discoveryLabel = computed(() => {
    const labels: string[] = [];
    if (this.sort() === 'mais-vendidos') labels.push('Mais vendidos');
    if (this.sort() === 'menor-preco') labels.push('Menor preço');
    if (this.sort() === 'maior-preco') labels.push('Maior preço');
    if (this.maxPrice() !== null) labels.push(`Até R$ ${this.maxPrice()}`);
    return labels.join(' · ');
  });

  constructor() {
    this.loadCategories();
    combineLatest([this.route.queryParamMap, this.refresh])
      .pipe(
        map(([params]) => ({
          category: params.get('categoria') ?? '',
          search: (params.get('busca') ?? '').trim(),
          sort: this.parseSort(params.get('ordem')),
          maxPrice: this.parsePrice(params.get('precoMax')),
          page: this.parsePage(params.get('pagina')),
        })),
        tap((params) => {
          this.selected.set(params.category);
          this.search.set(params.search);
          this.sort.set(params.sort);
          this.maxPrice.set(params.maxPrice);
          this.page.set(params.page);
          this.loading.set(true);
          this.error.set('');
          this.products.set([]);
        }),
        switchMap((params) =>
          this.catalog
            .products({
              category: params.category,
              search: params.search,
              sort: params.sort,
              maxPrice: params.maxPrice,
              page: params.page,
            })
            .pipe(
              catchError((err) => {
                this.error.set(
                  err.status === 422
                    ? 'Categoria ou página inválida. Selecione uma categoria abaixo.'
                    : 'Não foi possível carregar os produtos. Tente novamente.',
                );
                return of(null);
              }),
            ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        this.loading.set(false);
        this.products.set(result?.data ?? []);
        this.total.set(result?.meta.total ?? 0);
        this.lastPage.set(result?.meta.last_page ?? 1);
      });
  }

  loadCategories() {
    this.categoriesError.set(false);
    this.catalog
      .categories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (categories) => this.categories.set(categories),
        error: () => this.categoriesError.set(true),
      });
  }

  retry() {
    this.refresh.next(this.refresh.value + 1);
  }

  addToCart(productId: number) {
    if (this.addingProductId() !== null) return;
    this.addingProductId.set(productId);
    this.cartFeedback.set('');
    this.cart
      .add(productId)
      .pipe(finalize(() => this.addingProductId.set(null)))
      .subscribe({
        next: () => this.cartFeedback.set('Jogo adicionado ao carrinho.'),
        error: (error) => {
          if (error.status !== 401) this.cartFeedback.set('Não foi possível adicionar o jogo.');
        },
      });
  }

  private parsePage(value: string | null) {
    const page = Number(value);
    return Number.isSafeInteger(page) && page > 0 ? page : 1;
  }

  private parseSort(value: string | null): CatalogSort {
    return ['mais-vendidos', 'menor-preco', 'maior-preco'].includes(value ?? '')
      ? (value as CatalogSort)
      : 'recentes';
  }

  private parsePrice(value: string | null): number | null {
    if (value === null || value.trim() === '') return null;
    const price = Number(value);
    return Number.isFinite(price) && price >= 0 ? price : null;
  }
}
