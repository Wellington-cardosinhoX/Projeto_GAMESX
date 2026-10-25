import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'customer';
  status: 'ativo' | 'bloqueado';
  created_at: string;
  orders_count: number;
  orders_sum_total: number | string | null;
  orders_max_created_at: string | null;
}

export interface UserForm {
  name: string;
  email: string;
  role: 'admin' | 'customer';
  status: 'ativo' | 'bloqueado';
  password?: string;
  password_confirmation?: string;
}

export interface UsersPage {
  data: AdminUser[];
  current_page: number;
  last_page: number;
  total: number;
}

@Injectable({ providedIn: 'root' })
export class AdminUsersService {
  private http = inject(HttpClient);
  private api = 'http://localhost:8000/api/admin/users';

  list(search: string, status: string, role: string, page: number) {
    return this.http.get<UsersPage>(this.api, { params: { search, status, role, page } });
  }

  create(data: UserForm) {
    return this.http.post<AdminUser>(this.api, data);
  }

  update(id: number, data: Partial<UserForm>) {
    return this.http.patch<AdminUser>(`${this.api}/${id}`, data);
  }
}
