import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Category } from '../models/product.model';

@Injectable({ providedIn: 'root' })
export class CategoryService {
  private http = inject(HttpClient);
  private api = 'http://localhost:8000/api/admin/categories';

  list() {
    return this.http.get<Category[]>(this.api);
  }

  create(name: string, image: File | null) {
    const form = new FormData();
    form.append('name', name);
    if (image) form.append('image', image);

    return this.http.post<Category>(this.api, form);
  }

  update(id: number, name: string, image: File | null) {
    const form = new FormData();
    form.append('_method', 'PUT');
    form.append('name', name);
    if (image) form.append('image', image);

    return this.http.post<Category>(`${this.api}/${id}`, form);
  }

  destroy(id: number) {
    return this.http.delete<void>(`${this.api}/${id}`);
  }
}
