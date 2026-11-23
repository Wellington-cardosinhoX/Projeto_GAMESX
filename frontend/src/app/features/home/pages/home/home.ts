import { Component, DestroyRef, HostListener, computed, effect, inject, signal } from '@angular/core';
import { CurrencyPipe, DOCUMENT, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { CatalogCategory, CatalogService, PopularProduct } from '../../../../shared/services/catalog';
import { CartService } from '../../../../shared/services/cart';
import { Product } from '../../../../shared/models/product.model';

registerLocaleData(localePt, 'pt-BR');

@Component({
  imports: [RouterLink, CurrencyPipe],
  selector: 'app-home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})

export class Home {
  private document = inject(DOCUMENT);
  private destroyRef = inject(DestroyRef);
  private catalog = inject(CatalogService);
  private cart = inject(CartService);
  categories = signal<CatalogCategory[]>([]);
  loadingCategories = signal(false);
  categoriesError = signal(false);

  recentProducts = signal<Product[]>([]);
  loadingRecent = signal(false);
  recentError = signal(false);
  bestSellers = computed(() => this.popularProducts().filter(product => product.recentSales > 0).slice(0, 3));

  popularProducts = signal<PopularProduct[]>([]);
  loadingPopular = signal(false);
  popularError = signal(false);
  popularPage = signal(0);
  popularDirection = signal<'next' | 'previous'>('next');
  addingProductId = signal<number | null>(null);
  cartFeedback = signal('');
  private readonly popularPageSize = 4;
  visiblePopular = computed(() => this.popularProducts().slice(this.popularPage() * this.popularPageSize, (this.popularPage() + 1) * this.popularPageSize));
  hasNextPopular = computed(() => (this.popularPage() + 1) * this.popularPageSize < this.popularProducts().length);

  heroProducts = computed(() => this.popularProducts().filter(product => !!product.coverUrl).slice(0, 6));
  heroIndex = signal(0);
  heroProduct = computed(() => this.heroProducts()[this.heroIndex()] ?? this.heroProducts()[0] ?? null);
  heroPaused = signal(false);
  heroHovered = signal(false);
  private heroHidden = signal(this.document.hidden);
  private reducedMotion = signal(false);

  constructor() {
    const motion = this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (motion) {
      this.reducedMotion.set(motion.matches);
      const updateMotion = (event: MediaQueryListEvent) => this.reducedMotion.set(event.matches);
      motion.addEventListener('change', updateMotion);
      this.destroyRef.onDestroy(() => motion.removeEventListener('change', updateMotion));
    }
    effect(onCleanup => {
      const count = this.heroProducts().length;
      const index = this.heroIndex();
      if (count < 2 || this.heroPaused() || this.heroHovered() || this.heroHidden() || this.reducedMotion() || !this.document.defaultView) return;
      const timer = setTimeout(() => this.heroIndex.set((index + 1) % count), 6000);
      onCleanup(() => clearTimeout(timer));
    });
    this.loadCategories();
    this.loadPopular();
    this.loadRecent();
  }

  @HostListener('document:visibilitychange')
  onVisibilityChange() { this.heroHidden.set(this.document.hidden); }

  selectHero(index: number) {
    if (index >= 0 && index < this.heroProducts().length) this.heroIndex.set(index);
  }
  nextHero() {
    if (this.heroProducts().length) this.heroIndex.set((this.heroIndex() + 1) % this.heroProducts().length);
  }
  previousHero() {
    if (this.heroProducts().length) this.heroIndex.set((this.heroIndex() - 1 + this.heroProducts().length) % this.heroProducts().length);
  }
  pauseHeroOnFocus(event: FocusEvent) {
    if (!(event.target as HTMLElement).closest('.home-hero__pause')) this.heroPaused.set(true);
  }

  loadPopular() {
    this.loadingPopular.set(true);
    this.popularError.set(false);
    this.catalog.popular().pipe(finalize(() => this.loadingPopular.set(false))).subscribe({
      next: result => { this.popularProducts.set(result.data); this.popularPage.set(0); this.heroIndex.set(0); },
      error: () => this.popularError.set(true),
    });
  }

  loadRecent() {
    this.loadingRecent.set(true);
    this.recentError.set(false);
    this.catalog.products({ sort: 'recentes' }).pipe(finalize(() => this.loadingRecent.set(false))).subscribe({
      next: result => this.recentProducts.set(result.data.slice(0, 3)),
      error: () => this.recentError.set(true),
    });
  }

  previousPopular() {
    if (this.popularPage() > 0) {
      this.popularDirection.set('previous');
      this.popularPage.update(page => page - 1);
    }
  }

  nextPopular() {
    if (this.hasNextPopular()) {
      this.popularDirection.set('next');
      this.popularPage.update(page => page + 1);
    }
  }

  loadCategories() {
    this.loadingCategories.set(true);
    this.categoriesError.set(false);
    this.catalog.categories().pipe(finalize(() => this.loadingCategories.set(false))).subscribe({
      next: categories => this.categories.set(categories),
      error: () => this.categoriesError.set(true),
    });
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
}
