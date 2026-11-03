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
  relatedProducts?: Product[];
  images?: ProductImage[];
}

export interface ProductImage {
  id: number;
  url: string;
  isCover?: boolean;
}

export interface Category {
  id: number;
  name: string;
  imageUrl: string | null;
  totalProdutos?: number,
}
