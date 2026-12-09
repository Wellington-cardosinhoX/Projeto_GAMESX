import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { GameDetails } from './game-details';

describe('GameDetails', () => {
  const params = new BehaviorSubject(convertToParamMap({ id: '1' }));
  const game = {
    id: 1,
    name: 'Meu jogo',
    sku: 'GAME1',
    description: '<script>unsafe</script>',
    price: 49.9,
    category: 'Aventura',
    coverUrl: '/cover.jpg',
    images: [
      { id: 1, url: '/cover.jpg' },
      { id: 2, url: '/second.jpg' },
    ],
  };
  beforeEach(() => {
    params.next(convertToParamMap({ id: '1' }));
    TestBed.configureTestingModule({
      imports: [GameDetails],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: params,
            snapshot: { queryParams: { categoria: 'aventura', pagina: '2' } },
          },
        },
      ],
    });
  });
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('cycles through slides using the arrows and keyboard with an updated counter', () => {
    const fixture = TestBed.createComponent(GameDetails);
    TestBed.inject(HttpTestingController)
      .expectOne('http://localhost:8000/api/products/1')
      .flush({ data: game });
    fixture.detectChanges();
    const next = fixture.nativeElement.querySelector('.carousel-arrow--next');
    next.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.main-image img').getAttribute('src')).toBe(
      '/second.jpg',
    );
    expect(fixture.nativeElement.querySelector('.carousel-counter').textContent).toContain(
      'Imagem 2 de 2',
    );
    next.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedImage()).toBe('/cover.jpg');
    fixture.nativeElement
      .querySelector('.game-gallery')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedImage()).toBe('/second.jpg');
    fixture.nativeElement.querySelector('.carousel-arrow--previous').click();
    expect(fixture.componentInstance.selectedImage()).toBe('/cover.jpg');
  });

  it('shows only the cover without carousel controls when there are no extra images', () => {
    const fixture = TestBed.createComponent(GameDetails);
    TestBed.inject(HttpTestingController)
      .expectOne('http://localhost:8000/api/products/1')
      .flush({ data: { ...game, images: [game.images[0]] } });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.carousel-arrow')).toBeNull();
    expect(fixture.nativeElement.querySelector('.thumbnails')).toBeNull();
    expect(fixture.nativeElement.querySelector('.carousel-counter').textContent).toContain(
      'Imagem 1 de 1',
    );
  });

  it('uses horizontal swipes without treating vertical scrolling as navigation', () => {
    const fixture = TestBed.createComponent(GameDetails);
    TestBed.inject(HttpTestingController)
      .expectOne('http://localhost:8000/api/products/1')
      .flush({ data: game });
    const component = fixture.componentInstance;
    component.startTouch({ touches: [{ clientX: 200, clientY: 100 }] } as unknown as TouchEvent);
    component.endTouch({
      changedTouches: [{ clientX: 100, clientY: 110 }],
    } as unknown as TouchEvent);
    expect(component.selectedImage()).toBe('/second.jpg');
    component.startTouch({ touches: [{ clientX: 200, clientY: 100 }] } as unknown as TouchEvent);
    component.endTouch({
      changedTouches: [{ clientX: 180, clientY: 200 }],
    } as unknown as TouchEvent);
    expect(component.selectedImage()).toBe('/second.jpg');
  });

  it('allows moving to another image after an image fails to load', () => {
    const fixture = TestBed.createComponent(GameDetails);
    TestBed.inject(HttpTestingController)
      .expectOne('http://localhost:8000/api/products/1')
      .flush({ data: game });
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.main-image img').dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível carregar esta imagem');
    fixture.nativeElement.querySelector('.carousel-arrow--next').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.imageUnavailable()).toBe(false);
    expect(fixture.nativeElement.querySelector('.main-image img').getAttribute('src')).toBe(
      '/second.jpg',
    );
  });

  it('loads a direct link, escapes description and switches gallery images', () => {
    const fixture = TestBed.createComponent(GameDetails);
    TestBed.inject(HttpTestingController)
      .expectOne('http://localhost:8000/api/products/1')
      .flush({ data: game });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1').textContent).toBe('Meu jogo');
    expect(fixture.nativeElement.querySelector('.game-description script')).toBeNull();
    expect(fixture.nativeElement.querySelector('.game-description').textContent).toContain(
      '<script>',
    );
    fixture.nativeElement.querySelectorAll('.thumbnails button')[1].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.main-image img').getAttribute('src')).toBe(
      '/second.jpg',
    );
    expect(fixture.nativeElement.querySelector('.back-link').getAttribute('href')).toContain(
      'pagina=2',
    );
  });

  it('clears stale details when navigation leads to an unavailable game', () => {
    const fixture = TestBed.createComponent(GameDetails);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8000/api/products/1').flush({ data: game });
    params.next(convertToParamMap({ id: '2' }));
    http
      .expectOne('http://localhost:8000/api/products/2')
      .flush({}, { status: 404, statusText: 'Not found' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Jogo não encontrado');
    expect(fixture.nativeElement.querySelector('.game-layout')).toBeNull();
  });

  it('retries a failed request and renders missing optional information', () => {
    const fixture = TestBed.createComponent(GameDetails);
    const http = TestBed.inject(HttpTestingController);
    http
      .expectOne('http://localhost:8000/api/products/1')
      .flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.page-message button').click();
    http
      .expectOne('http://localhost:8000/api/products/1')
      .flush({ data: { ...game, description: null, coverUrl: null, images: [] } });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Imagem indisponível');
    expect(fixture.nativeElement.textContent).toContain('Ainda não há uma descrição');
    expect(fixture.nativeElement.querySelector('.related-games')).toBeNull();
  });

  it('shows related game cards linked to their own details', () => {
    const fixture = TestBed.createComponent(GameDetails);
    TestBed.inject(HttpTestingController)
      .expectOne('http://localhost:8000/api/products/1')
      .flush({ data: { ...game, relatedProducts: [{ ...game, id: 2, name: 'Outro jogo' }] } });
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector('.related-card');
    expect(link.textContent).toContain('Outro jogo');
    expect(link.getAttribute('href')).toContain('/jogos/2');
    expect(link.getAttribute('href')).toContain('categoria=aventura');
  });
});
