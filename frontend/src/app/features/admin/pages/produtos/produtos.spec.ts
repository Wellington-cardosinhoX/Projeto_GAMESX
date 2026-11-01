import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Produtos } from './produtos';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Product } from '../../../../shared/models/product.model';

describe('Produtos', () => {
  let component: Produtos;
  let fixture: ComponentFixture<Produtos>;
  let http: HttpTestingController;
  const related: Product = {
    id: 2,
    name: 'Outro jogo',
    sku: 'OTHER',
    description: null,
    price: 40,
    status: 'ativo',
    category: 'Aventura',
    categoryId: 1,
    coverUrl: null,
  };
  const game: Product = {
    ...related,
    id: 1,
    name: 'Principal',
    sku: 'MAIN',
    description: 'Descrição original',
    relatedProducts: [related],
  };

  beforeEach(async () => {
    let previewId = 0;
    vi.stubGlobal(
      'URL',
      class extends URL {
        static override createObjectURL = vi.fn(() => `blob:preview-${previewId++}`);
        static override revokeObjectURL = vi.fn();
      },
    );
    await TestBed.configureTestingModule({
      imports: [Produtos],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Produtos);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('http://localhost:8000/api/admin/products?page=1').flush({ data: [game] });
    http
      .expectOne('http://localhost:8000/api/admin/categories')
      .flush([{ id: 1, name: 'Aventura' }]);
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
    vi.unstubAllGlobals();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('loads gallery separately from the cover and submits additions and removals', () => {
    const existing = { id: 11, url: '/screenshot.jpg', isCover: false };
    component.editar({ ...game, images: [{ id: 10, url: '/cover.jpg', isCover: true }, existing] });
    http.expectOne('http://localhost:8000/api/admin/products?page=1').flush({ data: [] });
    expect(component.imagemPreview).toBe('/cover.jpg');
    expect(component.galeriaExistente).toEqual([existing]);
    const first = new File(['image'], 'first.png', { type: 'image/png' });
    const second = new File(['image'], 'second.jpg', { type: 'image/jpeg' });
    component.selecionarGaleria({
      target: { files: [first, second], value: 'files' },
    } as unknown as Event);
    expect(component.novasImagens.length).toBe(2);
    component.removerImagemExistente(existing);
    component.adicionarProduto();
    const request = http.expectOne('http://localhost:8000/api/admin/products/1');
    expect(request.request.body.getAll('gallery_images[]')).toEqual([first, second]);
    expect(request.request.body.getAll('removed_image_ids[]')).toEqual(['11']);
    expect(request.request.body.has('image')).toBe(false);
    request.flush({ data: game });
    http.expectOne('http://localhost:8000/api/admin/products?page=1').flush({ data: [game] });
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
    expect(component.novasImagens).toEqual([]);
  });

  it('rejects invalid files and more than eight images without losing accepted previews', () => {
    const file = new File(['image'], 'valid.png', { type: 'image/png' });
    component.selecionarGaleria({ target: { files: [file], value: '' } } as unknown as Event);
    component.selecionarGaleria({
      target: { files: [new File(['svg'], 'bad.svg', { type: 'image/svg+xml' })], value: '' },
    } as unknown as Event);
    expect(component.erroGaleria).toContain('JPG');
    expect(component.novasImagens.length).toBe(1);
    component.selecionarGaleria({
      target: { files: Array(8).fill(file), value: '' },
    } as unknown as Event);
    expect(component.erroGaleria).toContain('8 imagens');
    expect(component.novasImagens.length).toBe(1);
    component.removerNovaImagem(0);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview-0');
    expect(component.novasImagens.length).toBe(0);
  });

  it('keeps pending images after a failed save and discards them on cancel', () => {
    component.editar(game);
    http.expectOne('http://localhost:8000/api/admin/products?page=1').flush({ data: [] });
    component.selecionarGaleria({
      target: { files: [new File(['image'], 'valid.png', { type: 'image/png' })], value: '' },
    } as unknown as Event);
    component.adicionarProduto();
    http
      .expectOne('http://localhost:8000/api/admin/products/1')
      .flush({}, { status: 413, statusText: 'Too large' });
    expect(component.erroSalvar).toContain('menos imagens');
    expect(component.novasImagens.length).toBe(1);
    expect(component.modalAberto).toBe(true);
    component.fecharModal();
    expect(component.novasImagens.length).toBe(0);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview-0');
  });

  it('restores existing description and selection, excludes self and clears the saved selection', () => {
    component.editar(game);
    http
      .expectOne('http://localhost:8000/api/admin/products?page=1')
      .flush({ data: [game, related], meta: { last_page: 1 } });
    expect(component.novoProduto.description).toBe('Descrição original');
    expect(component.relacionados.map((p) => p.id)).toEqual([2]);
    expect(component.opcoesRelacionados().map((p) => p.id)).toEqual([2]);
    component.removerRelacionado(2);
    component.adicionarProduto();
    const request = http.expectOne('http://localhost:8000/api/admin/products/1');
    expect(request.request.body.get('related_product_ids')).toBe('');
    expect(request.request.body.get('description')).toBe('Descrição original');
    request.flush({ data: game });
    http.expectOne('http://localhost:8000/api/admin/products?page=1').flush({ data: [game] });
    expect(component.modalAberto).toBe(false);
  });

  it('searches other pages without losing selection and submits selected IDs', () => {
    component.editar(game);
    http
      .expectOne('http://localhost:8000/api/admin/products?page=1')
      .flush({ data: [], meta: { last_page: 2 } });
    component.buscaRelacionados = 'OTHER';
    component.buscarRelacionados(2);
    const candidate = { ...related, id: 3, sku: 'OTHER-3' };
    http
      .expectOne((req) => req.params.get('search') === 'OTHER' && req.params.get('page') === '2')
      .flush({ data: [candidate], meta: { last_page: 2 } });
    component.adicionarRelacionado(candidate);
    component.adicionarRelacionado(candidate);
    expect(component.relacionados.map((p) => p.id)).toEqual([2, 3]);
    component.adicionarProduto();
    const request = http.expectOne('http://localhost:8000/api/admin/products/1');
    expect(request.request.body.getAll('related_product_ids[]')).toEqual(['2', '3']);
    request.flush(
      { errors: { related_product_ids: ['Seleção inválida'] } },
      { status: 422, statusText: 'Unprocessable' },
    );
    expect(component.relacionados.length).toBe(2);
    expect(component.salvando).toBe(false);
    expect(component.modalAberto).toBe(true);
  });

  it('limits recommendations to six and displays search failures without removing selections', () => {
    component.editar(game);
    http
      .expectOne('http://localhost:8000/api/admin/products?page=1')
      .flush({}, { status: 500, statusText: 'Error' });
    expect(component.erroRelacionados()).toContain('Não foi possível');
    expect(component.relacionados.length).toBe(1);
    for (let id = 3; id <= 9; id++) component.adicionarRelacionado({ ...related, id });
    component.adicionarRelacionado(game);
    expect(component.relacionados.length).toBe(6);
    expect(component.relacionadoSelecionado(1)).toBe(false);
  });
});
