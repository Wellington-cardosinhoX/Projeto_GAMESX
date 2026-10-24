import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { CategoryService } from '../../../../shared/services/category';
import { Category } from '../../../../shared/models/product.model';

@Component({
  selector: 'app-categorias',
  imports: [FormsModule],
  templateUrl: './categorias.html',
  styleUrl: './categorias.css',
})
export class Categorias implements OnInit {
  private service = inject(CategoryService);
  categorias = signal<Category[]>([]);
  carregando = signal(false);
  salvando = signal(false);
  erroLista = signal('');
  erroCadastro = signal('');
  sucesso = signal('');
  nome = '';

  ngOnInit() {
    this.carregar();
  }

  carregar() {
    this.carregando.set(true);
    this.erroLista.set('');
    this.service.list().pipe(finalize(() => this.carregando.set(false))).subscribe({
      next: categorias => this.categorias.set(categorias),
      error: () => this.erroLista.set('Não foi possível carregar as categorias. Tente novamente.'),
    });
  }

  adicionar() {
    if (this.salvando()) return;
    this.erroCadastro.set('');
    this.sucesso.set('');
    const name = this.nome.trim();
    if (!name || name.length > 60) {
      this.erroCadastro.set('Informe um nome com até 60 caracteres.');
      return;
    }
    this.salvando.set(true);
    this.service.create(name).pipe(finalize(() => this.salvando.set(false))).subscribe({
      next: () => {
        this.nome = '';
        this.sucesso.set('Categoria adicionada com sucesso.');
        this.carregar();
      },
      error: err => this.erroCadastro.set(
        err.error?.errors?.name?.[0] ?? 'Não foi possível adicionar a categoria. Tente novamente.'
      ),
    });
  }
}
