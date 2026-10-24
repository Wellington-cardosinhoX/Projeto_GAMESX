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

  create(name: string) {
    return this.http.post<Category>(this.api, { name });
  }
}
