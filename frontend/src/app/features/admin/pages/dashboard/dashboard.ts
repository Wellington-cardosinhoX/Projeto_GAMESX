import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, expand, finalize, forkJoin, reduce } from 'rxjs';
import { ProductService } from '../../../../shared/services/product';
import { CategoryService } from '../../../../shared/services/category';
import { Category, Product } from '../../../../shared/models/product.model';

@Component({
  imports: [RouterLink, CurrencyPipe, DatePipe],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit {
  private productsService = inject(ProductService);
  private categoryService = inject(CategoryService);
  private destroyRef = inject(DestroyRef);
  produtos = signal<Product[]>([]);
  categorias = signal<Category[]>([]);
  carregando = signal(true);
  erro = signal('');
  atualizadoEm = signal<Date | null>(null);
  ativos = computed(() => this.produtos().filter(p => p.status === 'ativo').length);
  inativos = computed(() => this.produtos().filter(p => p.status === 'inativo').length);
  recentes = computed(() => this.produtos().slice(0, 5));
  semImagem = computed(() => this.produtos().filter(p => !p.coverUrl).length);
  percentualAtivo = computed(() => this.produtos().length
    ? Math.round(this.ativos() / this.produtos().length * 100) : 0);
  distribuicao = computed(() => this.categorias().map(c => {
    const total = this.produtos().filter(p => p.categoryId === c.id).length;
    return { ...c, total, percentual: this.produtos().length ? total / this.produtos().length * 100 : 0 };
  }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)).slice(0, 5));

  ngOnInit() { this.carregar(); }

  carregar() {
    this.carregando.set(true);
    this.erro.set('');
    const produtos = this.productsService.list().pipe(
      expand(res => res.meta && res.meta.current_page < res.meta.last_page
        ? this.productsService.list('', res.meta.current_page + 1) : EMPTY),
      reduce((todos, res) => [...todos, ...res.data], [] as Product[]),
    );
    forkJoin({ produtos, categorias: this.categoryService.list() }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.carregando.set(false)),
    ).subscribe({
      next: res => {
        this.produtos.set(res.produtos);
        this.categorias.set(res.categorias);
        this.atualizadoEm.set(new Date());
      },
      error: () => this.erro.set('Não foi possível atualizar o dashboard. Tente novamente.'),
    });
  }
}
