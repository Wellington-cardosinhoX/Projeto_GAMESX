import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Product, Category } from '../models/product.model';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private http = inject(HttpClient);
  private api = 'http://localhost:8000/api/admin';

  list(search = '', page = 1) {
    const params: { search?: string; page: number } = { page };

    if (search) {
      params.search = search;
    }

    return this.http.get<{ data: Product[]; meta?: { current_page: number; last_page: number; total: number } }>(
      `${this.api}/products`,
      { params }
    );
  }

  categories() {
    return this.http.get<Category[]>(`${this.api}/categories`);
  }

  create(form: FormData) {
    return this.http.post<{ data: Product }>(`${this.api}/products`, form);
  }

  update(id: number, form: FormData) {
    form.append('_method', 'PUT');
    return this.http.post<{ data: Product }>(`${this.api}/products/${id}`, form);
  }

  remove(id: number) {
    return this.http.delete<void>(`${this.api}/products/${id}`);
  }
}
