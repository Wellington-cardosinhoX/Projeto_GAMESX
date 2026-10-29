import { Component, inject, OnInit, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ProductService } from '../../../../shared/services/product';
import { Category, Product } from '../../../../shared/models/product.model';


@Component({
  imports: [FormsModule, CurrencyPipe],
  selector: 'app-produtos',
  styleUrl: './produtos.css',
  templateUrl: './produtos.html',
})


export class Produtos implements OnInit {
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

  novoProduto = this.produtoVazio();
  imagemArquivo: File | null = null;
  imagemPreview: string | null = null;

  private produtoVazio() {
    return { name: '', sku: '', price: null as number | null, status: 'ativo', categoryId: null as number | null };
  }

  fecharModal() {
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
    this.productService.categories().subscribe(c => this.categorias.set(c));
  }

  carregar() {
    this.carregando.set(true);
    this.productService.list(this.termo)
      .pipe(finalize(() => this.carregando.set(false)))
      .subscribe({
        next: res => this.produtos.set(res.data),
        error: () => this.produtos.set([]),
      });
  }

  buscar(e: Event) {
    e.preventDefault();
    this.carregar();
  }

  abrirModal() {
    this.erroSalvar = '';
    this.editingId = null;
    this.novoProduto = this.produtoVazio();
    this.imagemArquivo = null;
    this.imagemPreview = null;
    this.erros = {};
    this.modalAberto = true;
  }

  editar(p: Product) {
    this.erroSalvar = '';
    this.editingId = p.id;
    this.novoProduto = { name: p.name, sku: p.sku, price: p.price, status: p.status, categoryId: p.categoryId };
    this.imagemArquivo = null;
    this.imagemPreview = p.coverUrl;
    this.erros = {};
    this.modalAberto = true;
  }

  selecionarImagem(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0] ?? null;
    this.imagemArquivo = file;
    this.imagemPreview = file ? URL.createObjectURL(file) : this.imagemPreview;
  }

  adicionarProduto() {
    this.erroSalvar = '';
    this.erros = {};
    const form = new FormData();
    form.append('name', this.novoProduto.name);
    form.append('sku', this.novoProduto.sku);
    form.append('price', String(this.novoProduto.price));
    form.append('status', this.novoProduto.status);
    form.append('category_id', String(this.novoProduto.categoryId));
    if (this.imagemArquivo) form.append('image', this.imagemArquivo);

    const req = this.editingId
      ? this.productService.update(this.editingId, form)
      : this.productService.create(form);

    req.subscribe({
      next: () => { this.carregar(); this.fecharModal(); },
      error: (err) => {
        this.erros = err.error?.errors ?? {};
        if (Object.keys(this.erros).length === 0) {
          this.erroSalvar = 'Não foi possível salvar o produto. Tente novamente.';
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
      error: () => this.excluindo = false,
    });
  }
}
