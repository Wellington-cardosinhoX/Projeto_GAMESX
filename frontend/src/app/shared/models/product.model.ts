export interface Product {
    id: number;
    name: string;
    sku: string;
    description: string | null;
    price: number;
    status: 'ativo' | 'inativo';
    category: string | null;
    categoryId: number;
    coverUrl: string | null;
}

export interface Category {
  id: number;
  name: string;
}

export interface Image {
  id: number;
  productId: number;
  path: string;
  isCover: number;
  position: number;
}