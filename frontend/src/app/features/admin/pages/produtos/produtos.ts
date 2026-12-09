import { Component, inject, OnInit, OnDestroy, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize, Subscription } from 'rxjs';
import { ProductService } from '../../../../shared/services/product';
import { Category, Product, ProductImage } from '../../../../shared/models/product.model';

@Component({
  imports: [FormsModule, CurrencyPipe],
  selector: 'app-produtos',
  styleUrls: ['./produtos.css', './related-picker.css', './product-gallery.css'],
  templateUrl: './produtos.html',
})
export class Produtos implements OnInit, OnDestroy {
  private productService = inject(ProductService);

  objectKeys = Object.keys;

  produtos = signal<Product[]>([]);
  categorias = signal<Category[]>([]);
  carregando = signal(false);
  modalAberto = false;
  editingId: number | null = null;
  produtoParaExcluir: Product | null = null;
  excluindo = false;
  termo = '';
  erros: Record<string, string[]> = {};
  erroSalvar = '';
  salvando = false;
  relacionados: Product[] = [];
  opcoesRelacionados = signal<Product[]>([]);
  buscaRelacionados = '';
  paginaRelacionados = 1;
  ultimaPaginaRelacionados = 1;
  carregandoRelacionados = signal(false);
  erroRelacionados = signal('');
  private consultaRelacionados?: Subscription;

  novoProduto = this.produtoVazio();
  imagemArquivo: File | null = null;
  imagemPreview: string | null = null;
  galeriaExistente: ProductImage[] = [];
  novasImagens: { file: File; url: string }[] = [];
  imagensRemovidas: number[] = [];
  erroGaleria = '';
  private capaObjectUrl: string | null = null;

  private produtoVazio() {
    return {
      name: '',
      sku: '',
      description: '',
      price: null as number | null,
      status: 'ativo',
      categoryId: null as number | null,
    };
  }

  fecharModal() {
    if (this.salvando) return;
    this.consultaRelacionados?.unsubscribe();
    this.limparGaleria();
    this.erroSalvar = '';
    this.modalAberto = false;
    this.editingId = null;
    this.novoProduto = this.produtoVazio();
    this.imagemArquivo = null;
    this.imagemPreview = null;
    this.erros = {};
  }

  ngOnInit() {
    this.carregar();
    this.productService.categories().subscribe((c) => this.categorias.set(c));
  }

  carregar() {
    this.carregando.set(true);
    this.productService
      .list(this.termo)
      .pipe(finalize(() => this.carregando.set(false)))
      .subscribe({
        next: (res) => this.produtos.set(res.data),
        error: () => this.produtos.set([]),
      });
  }

  buscar(e: Event) {
    e.preventDefault();
    this.carregar();
  }

  abrirModal() {
    this.limparGaleria();
    this.erroSalvar = '';
    this.editingId = null;
    this.novoProduto = this.produtoVazio();
    this.imagemArquivo = null;
    this.imagemPreview = null;
    this.erros = {};
    this.modalAberto = true;
    this.prepararRelacionados([]);
  }

  editar(p: Product) {
    this.limparGaleria();
    this.galeriaExistente = (p.images ?? []).filter((image) => !image.isCover);
    this.erroSalvar = '';
    this.editingId = p.id;
    this.novoProduto = {
      name: p.name,
      sku: p.sku,
      description: p.description ?? '',
      price: p.price,
      status: p.status,
      categoryId: p.categoryId,
    };
    this.imagemArquivo = null;
    this.imagemPreview = p.images
      ? (p.images.find((image) => image.isCover)?.url ?? null)
      : p.coverUrl;
    this.erros = {};
    this.modalAberto = true;
    this.prepararRelacionados(p.relatedProducts ?? []);
  }

  private prepararRelacionados(produtos: Product[]) {
    this.relacionados = [...produtos];
    this.buscaRelacionados = '';
    this.buscarRelacionados();
  }

  buscarRelacionados(pagina = 1) {
    this.consultaRelacionados?.unsubscribe();
    this.paginaRelacionados = pagina;
    this.erroRelacionados.set('');
    this.opcoesRelacionados.set([]);
    this.carregandoRelacionados.set(true);
    this.consultaRelacionados = this.productService
      .list(this.buscaRelacionados.trim(), pagina)
      .pipe(finalize(() => this.carregandoRelacionados.set(false)))
      .subscribe({
        next: (res) => {
          this.opcoesRelacionados.set(res.data.filter((p) => p.id !== this.editingId));
          this.ultimaPaginaRelacionados = res.meta?.last_page ?? 1;
        },
        error: () =>
          this.erroRelacionados.set('Não foi possível buscar os jogos. Tente novamente.'),
      });
  }

  relacionadoSelecionado(id: number) {
    return this.relacionados.some((p) => p.id === id);
  }
  adicionarRelacionado(produto: Product) {
    if (
      this.salvando ||
      this.relacionados.length >= 6 ||
      this.relacionadoSelecionado(produto.id) ||
      produto.id === this.editingId
    )
      return;
    this.relacionados = [...this.relacionados, produto];
  }
  removerRelacionado(id: number) {
    if (!this.salvando) this.relacionados = this.relacionados.filter((p) => p.id !== id);
  }
  ngOnDestroy() {
    this.consultaRelacionados?.unsubscribe();
    this.limparGaleria();
  }

  selecionarImagem(e: Event) {
    if (this.salvando) return;
    const file = (e.target as HTMLInputElement).files?.[0] ?? null;
    (e.target as HTMLInputElement).value = '';
    if (!file) return;
    if (
      !this.validarImagens([file]) ||
      !this.validarTamanhoEnvio([file, ...this.novasImagens.map((image) => image.file)])
    )
      return;
    if (this.capaObjectUrl) URL.revokeObjectURL(this.capaObjectUrl);
    this.imagemArquivo = file;
    this.capaObjectUrl = URL.createObjectURL(file);
    this.imagemPreview = this.capaObjectUrl;
    this.erroGaleria = '';
  }

  selecionarGaleria(event: Event) {
    if (this.salvando) return;
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length) return;
    if (this.galeriaExistente.length + this.novasImagens.length + files.length > 8) {
      this.erroGaleria =
        'Cada jogo pode ter até 8 imagens extras. Remova uma imagem para adicionar outra.';
      return;
    }
    const uploads = [
      ...files,
      ...this.novasImagens.map((image) => image.file),
      ...(this.imagemArquivo ? [this.imagemArquivo] : []),
    ];
    if (!this.validarImagens(files) || !this.validarTamanhoEnvio(uploads)) return;
    this.novasImagens = [
      ...this.novasImagens,
      ...files.map((file) => ({ file, url: URL.createObjectURL(file) })),
    ];
    this.erroGaleria = '';
  }

  removerImagemExistente(image: ProductImage) {
    if (this.salvando) return;
    this.imagensRemovidas.push(image.id);
    this.galeriaExistente = this.galeriaExistente.filter((item) => item.id !== image.id);
    this.erroGaleria = '';
  }

  removerNovaImagem(index: number) {
    if (this.salvando) return;
    URL.revokeObjectURL(this.novasImagens[index].url);
    this.novasImagens = this.novasImagens.filter((_, i) => i !== index);
    this.erroGaleria = '';
  }

  private validarImagens(files: File[]) {
    if (
      files.some(
        (file) =>
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
          file.size > 2 * 1024 * 1024,
      )
    ) {
      this.erroGaleria = 'Use imagens JPG, PNG ou WebP de até 2 MB cada.';
      return false;
    }
    return true;
  }

  private validarTamanhoEnvio(files: File[]) {
    if (files.reduce((size, file) => size + file.size, 0) > 10 * 1024 * 1024) {
      this.erroGaleria =
        'Envie até 10 MB por vez, incluindo a capa. Você pode salvar e adicionar mais imagens depois.';
      return false;
    }
    return true;
  }

  private limparGaleria() {
    if (this.capaObjectUrl) URL.revokeObjectURL(this.capaObjectUrl);
    this.capaObjectUrl = null;
    this.novasImagens.forEach((image) => URL.revokeObjectURL(image.url));
    this.novasImagens = [];
    this.galeriaExistente = [];
    this.imagensRemovidas = [];
    this.erroGaleria = '';
  }

  adicionarProduto() {
    if (this.salvando) return;
    this.erroSalvar = '';
    this.erros = {};
    const form = new FormData();
    form.append('name', this.novoProduto.name);
    form.append('sku', this.novoProduto.sku);
    form.append('description', this.novoProduto.description);
    if (this.relacionados.length) {
      this.relacionados.forEach((p) => form.append('related_product_ids[]', String(p.id)));
    } else {
      form.append('related_product_ids', '');
    }
    form.append('price', String(this.novoProduto.price));
    form.append('status', this.novoProduto.status);
    form.append('category_id', String(this.novoProduto.categoryId));
    if (this.imagemArquivo) form.append('image', this.imagemArquivo);
    this.novasImagens.forEach((image) => form.append('gallery_images[]', image.file));
    this.imagensRemovidas.forEach((id) => form.append('removed_image_ids[]', String(id)));

    const req = this.editingId
      ? this.productService.update(this.editingId, form)
      : this.productService.create(form);

    this.salvando = true;
    req.subscribe({
      next: () => {
        this.salvando = false;
        this.carregar();
        this.fecharModal();
      },
      error: (err) => {
        this.salvando = false;
        this.erros = err.error?.errors ?? {};
        if (Object.keys(this.erros).length === 0) {
          this.erroSalvar =
            err.status === 413
              ? 'O envio excedeu o limite do servidor. Tente enviar menos imagens por vez.'
              : 'Não foi possível salvar o produto. Tente novamente.';
        }
      },
    });
  }

  deletar(p: Product) {
    this.produtoParaExcluir = p;
  }

  fecharModalExcluir() {
    if (this.excluindo) return;
    this.produtoParaExcluir = null;
  }

  confirmarExclusao() {
    const produto = this.produtoParaExcluir;
    if (!produto || this.excluindo) return;

    this.excluindo = true;
    this.productService.remove(produto.id).subscribe({
      next: () => {
        this.carregar();
        this.produtoParaExcluir = null;
        this.excluindo = false;
      },
      error: () => (this.excluindo = false),
    });
  }
}
