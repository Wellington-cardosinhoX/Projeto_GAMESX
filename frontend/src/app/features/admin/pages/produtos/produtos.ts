import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface Produto {
  imagem: string | null;
  nome: string;
  sku: string;
  categoria: string;
  preco: number;
  estoque: number;
  ativo: boolean;
}


@Component({
  imports: [FormsModule],
  selector: 'app-produtos',
  styleUrl: './produtos.css',
  templateUrl: './produtos.html',
})
export class Produtos {
  modalAberto = false;
  imagemPreview: string | null = null;
  novoProduto: Produto = this.criarProdutoVazio();
  produtos: Produto[] = [{
    imagem: null,
    nome: 'CYBERPUNK',
    sku: 'GM-4554',
    categoria: 'AÇÃO',
    preco: 200,
    estoque: 124,
    ativo: true,
  }];

  abrirModal(): void {
    this.modalAberto = true;
  }

  fecharModal(): void {
    this.modalAberto = false;
    this.imagemPreview = null;
    this.novoProduto = this.criarProdutoVazio();
  }

  selecionarImagem(event: Event): void {
    const input = event.target as HTMLInputElement;
    const arquivo = input.files?.[0];

    if (!arquivo) return;

    this.imagemPreview = URL.createObjectURL(arquivo);
  }

  adicionarProduto(): void {
    this.produtos = [...this.produtos, { ...this.novoProduto, imagem: this.imagemPreview }];
    this.fecharModal();
  }

  private criarProdutoVazio(): Produto {
    return { imagem: null, nome: '', sku: '', categoria: '', preco: 0, estoque: 0, ativo: true };
  }
}
