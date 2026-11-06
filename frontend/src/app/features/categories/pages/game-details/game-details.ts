import { Component, DestroyRef, LOCALE_ID, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DOCUMENT, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BehaviorSubject, catchError, combineLatest, finalize, of, switchMap, tap } from 'rxjs';
import { CatalogService, ProductDetails } from '../../../../shared/services/catalog';
import { CartService } from '../../../../shared/services/cart';

registerLocaleData(localePt, 'pt-BR');

@Component({
  selector: 'app-game-details',
  imports: [RouterLink, CurrencyPipe],
  providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }],
  templateUrl: './game-details.html',
  styleUrl: './game-details.css',
})
export class GameDetails {
  private document = inject(DOCUMENT);
  private catalog = inject(CatalogService);
  private cart = inject(CartService);
  private route = inject(ActivatedRoute);
  private refresh = new BehaviorSubject(0);
  product = signal<ProductDetails | null>(null);
  selectedImage = signal<string | null>(null);
  galleryImages = computed(() => {
    const game = this.product();
    return game?.images.length
      ? game.images
      : game?.coverUrl
        ? [{ id: 0, url: game.coverUrl }]
        : [];
  });
  selectedIndex = computed(() =>
    Math.max(
      0,
      this.galleryImages().findIndex((image) => image.url === this.selectedImage()),
    ),
  );
  imageUnavailable = signal(false);
  private touchOrigin: { x: number; y: number } | null = null;
  loading = signal(true);
  error = signal('');
  notFound = signal(false);
  addingToCart = signal(false);
  cartFeedback = signal('');
  backParams = this.route.snapshot.queryParams;

  constructor() {
    combineLatest([this.route.paramMap, this.refresh])
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set('');
          this.notFound.set(false);
          this.product.set(null);
          this.selectedImage.set(null);
          this.imageUnavailable.set(false);
          this.touchOrigin = null;
          this.backParams = this.route.snapshot.queryParams;
        }),
        switchMap(([params]) =>
          this.catalog.product(params.get('id') ?? '').pipe(
            catchError((error) => {
              this.notFound.set(error.status === 404);
              this.error.set(
                error.status === 404
                  ? 'Este jogo não está disponível no catálogo.'
                  : 'Não foi possível carregar o jogo. Tente novamente.',
              );
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((result) => {
        this.product.set(result?.data ?? null);
        this.selectedImage.set(result?.data.coverUrl ?? result?.data.images[0]?.url ?? null);
        this.loading.set(false);
      });
  }

  retry() {
    this.refresh.next(this.refresh.value + 1);
  }

  selectImage(url: string) {
    this.imageUnavailable.set(false);
    this.selectedImage.set(url);
  }

  moveImage(direction: number) {
    const images = this.galleryImages();
    if (images.length < 2) return;
    this.selectImage(
      images[(this.selectedIndex() + direction + images.length) % images.length].url,
    );
  }

  onGalleryKey(event: KeyboardEvent) {
    if (this.galleryImages().length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    this.moveImage(event.key === 'ArrowRight' ? 1 : -1);
  }

  startTouch(event: TouchEvent) {
    this.touchOrigin =
      event.touches.length === 1
        ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
        : null;
  }

  endTouch(event: TouchEvent) {
    const start = this.touchOrigin;
    this.touchOrigin = null;
    if (!start || !event.changedTouches.length) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) this.moveImage(dx < 0 ? 1 : -1);
  }

  cancelTouch() {
    this.touchOrigin = null;
  }

  scrollToSection(event: Event, id: string) {
    event.preventDefault();
    this.document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }

  scrollToTop() {
    this.document.documentElement.scrollTop = 0;
    this.document.body.scrollTop = 0;
  }

  addToCart(productId: number) {
    if (this.addingToCart()) return;
    this.addingToCart.set(true);
    this.cartFeedback.set('');
    this.cart.add(productId).pipe(finalize(() => this.addingToCart.set(false))).subscribe({
      next: () => this.cartFeedback.set('Jogo adicionado ao carrinho.'),
      error: error => {
        if (error.status !== 401) this.cartFeedback.set('Não foi possível adicionar o jogo.');
      },
    });
  }
}
