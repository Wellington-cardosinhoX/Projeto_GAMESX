import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Product } from '../models/product.model';

export interface CatalogCategory {
  id: number;
  name: string;
  slug: string;
  imageUrl: string | null;
  products_count: number;
}

export interface CatalogPage {
  data: Product[];
  meta: { current_page: number; last_page: number; total: number };
}

export type CatalogSort = 'recentes' | 'mais-vendidos' | 'menor-preco' | 'maior-preco';

export interface CatalogFilters {
  category?: string;
  search?: string;
  sort?: CatalogSort;
  maxPrice?: number | null;
  page?: number;
}

export interface PopularProduct extends Product {
  recentSales: number;
}

export interface ProductDetails extends Product {
  images: { id: number; url: string }[];
}

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private http = inject(HttpClient);
  private api = 'http://localhost:8000/api';
  categories() {
    return this.http.get<CatalogCategory[]>(`${this.api}/categories`);
  }
  popular() {
    return this.http.get<{ data: PopularProduct[] }>(`${this.api}/products/popular`);
  }
  product(id: string) {
    return this.http.get<{ data: ProductDetails }>(
      `${this.api}/products/${encodeURIComponent(id)}`,
    );
  }
  products(filters: CatalogFilters = {}) {
    const params: Record<string, string | number> = { page: filters.page ?? 1 };

    if (filters.category) params['category'] = filters.category;
    if (filters.search) params['search'] = filters.search;
    if (filters.sort) params['sort'] = filters.sort;
    if (filters.maxPrice !== null && filters.maxPrice !== undefined) {
      params['max_price'] = filters.maxPrice;
    }

    return this.http.get<CatalogPage>(`${this.api}/products`, { params });
  }
}
