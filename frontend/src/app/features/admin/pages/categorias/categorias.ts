import {
  Component,
  computed,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { CategoryService } from '../../../../shared/services/category';
import { Category } from '../../../../shared/models/product.model';

@Component({
  selector: 'app-categorias',
  imports: [FormsModule],
  templateUrl: './categorias.html',
  styleUrls: ['../produtos/produtos.css', './categorias.css'],
})
export class Categorias implements OnInit, OnDestroy {
  private service = inject(CategoryService);
  categorias = signal<Category[]>([]);
  carregando = signal(false);
  salvando = signal(false);
  erroLista = signal('');
  erroCadastro = signal('');
  erroImagem = signal('');
  sucesso = signal('');
  excluindo = signal(false);
  erroExclusao = signal('');
  nome = '';
  termo = '';
  busca = signal('');
  categoriasFiltradas = computed(() =>
    this.categorias().filter((categoria) =>
      categoria.name.toLocaleLowerCase('pt-BR').includes(this.busca()),
    ),
  );
  modalAberto = false;
  editingId: number | null = null;
  categoriaParaExcluir: Category | null = null;
  imagemArquivo: File | null = null;
  imagemPreview: string | null = null;
  private imagemObjectUrl: string | null = null;

  buscar() {
    this.busca.set(this.termo.trim().toLocaleLowerCase('pt-BR'));
  }

  abrirModal() {
    this.limparImagem();
    this.editingId = null;
    this.nome = '';
    this.erroCadastro.set('');
    this.modalAberto = true;
  }

  editar(categoria: Category) {
    this.abrirModal();
    this.editingId = categoria.id;
    this.nome = categoria.name;
    this.imagemPreview = categoria.imageUrl;
  }

  fecharModal() {
    if (this.salvando()) return;
    this.modalAberto = false;
    this.erroCadastro.set('');
    this.limparImagem();
  }

  deletar(categoria: Category) {
    this.erroExclusao.set('');
    this.categoriaParaExcluir = categoria;
  }

  fecharModalExcluir() {
    if (this.excluindo()) return;
    this.categoriaParaExcluir = null;
    this.erroExclusao.set('');
  }

  @HostListener('document:keydown.escape')
  fecharModais() {
    this.fecharModal();
    this.fecharModalExcluir();
  }

  salvarCategoria() {
    if (this.editingId !== null) {
      this.salvarEdicao();
      return;
    }
    this.adicionar();
  }

  salvarEdicao() {
    if (this.salvando() || this.editingId === null) return;
    this.erroCadastro.set('');
    this.sucesso.set('');
    const name = this.nome.trim();
    if (!name || name.length > 60) {
      this.erroCadastro.set('Informe um nome com até 60 caracteres.');
      return;
    }
    this.salvando.set(true);
    this.service
      .update(this.editingId, name, this.imagemArquivo)
      .pipe(finalize(() => this.salvando.set(false)))
      .subscribe({
        next: () => {
          this.editingId = null;
          this.nome = '';
          this.modalAberto = false;
          this.limparImagem();
          this.sucesso.set('Categoria atualizada com sucesso.');
          this.carregar();
        },
        error: (err) => {
          this.erroCadastro.set(
            err.error?.errors?.name?.[0] ??
              'Não foi possível atualizar a categoria. Tente novamente.',
          );
        },
      });
  }

  confirmarExclusao() {
    const categoria = this.categoriaParaExcluir;
    if (!categoria || this.excluindo()) return;

    this.erroExclusao.set('');
    this.excluindo.set(true);
    this.service
      .destroy(categoria.id)
      .pipe(finalize(() => this.excluindo.set(false)))
      .subscribe({
        next: () => {
          this.categorias.update((categorias) =>
            categorias.filter((item) => item.id !== categoria.id),
          );
          this.categoriaParaExcluir = null;
          this.sucesso.set('Categoria excluída com sucesso.');
        },
        error: (error) => {
          this.erroExclusao.set(
            error.error?.message ?? 'Não foi possível excluir a categoria. Tente novamente.',
          );
        },
      });
  }

  selecionarImagem(event: Event) {
    if (this.salvando()) return;
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (!file) return;

    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      this.erroImagem.set('Use uma imagem JPG, PNG ou WebP de até 2 MB.');
      return;
    }

    if (this.imagemObjectUrl) URL.revokeObjectURL(this.imagemObjectUrl);
    this.imagemArquivo = file;
    this.imagemObjectUrl = URL.createObjectURL(file);
    this.imagemPreview = this.imagemObjectUrl;
    this.erroImagem.set('');
  }

  private limparImagem() {
    if (this.imagemObjectUrl) URL.revokeObjectURL(this.imagemObjectUrl);
    this.imagemObjectUrl = null;
    this.imagemArquivo = null;
    this.imagemPreview = null;
    this.erroImagem.set('');
  }

  ngOnInit() {
    this.carregar();
  }

  ngOnDestroy() {
    this.limparImagem();
  }

  carregar() {
    this.carregando.set(true);
    this.erroLista.set('');
    this.service
      .list()
      .pipe(finalize(() => this.carregando.set(false)))
      .subscribe({
        next: (categorias) => this.categorias.set(categorias),
        error: () =>
          this.erroLista.set('Não foi possível carregar as categorias. Tente novamente.'),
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
    this.service
      .create(name, this.imagemArquivo)
      .pipe(finalize(() => this.salvando.set(false)))
      .subscribe({
        next: () => {
          this.nome = '';
          this.modalAberto = false;
          this.limparImagem();
          this.sucesso.set('Categoria adicionada com sucesso.');
          this.carregar();
        },
        error: (err) => {
          this.erroImagem.set(err.error?.errors?.image?.[0] ?? '');
          this.erroCadastro.set(
            err.error?.errors?.name?.[0] ??
              (err.error?.errors?.image
                ? ''
                : 'Não foi possível adicionar a categoria. Tente novamente.'),
          );
        },
      });
  }
}
