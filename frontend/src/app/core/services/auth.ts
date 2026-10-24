import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: string;
}

@Injectable({ providedIn: 'root' })
export class Auth {
  private http = inject(HttpClient);
  private router = inject(Router);
  private api = 'http://localhost:8000/api';

  token = signal<string | null>(localStorage.getItem('token'));
  user = signal<AuthUser | null>(JSON.parse(localStorage.getItem('user') ?? 'null'));

  isLoggedIn = computed(() => !!this.token());
  isAdmin = computed(() => this.user()?.role === 'admin');


  register(name: string, email: string, password: string, passwordConfirmation: string) {
  return this.http
    .post<{ token: string; user: AuthUser }>(`${this.api}/register`, {
      name,
      email,
      password,
      password_confirmation: passwordConfirmation,
    })
    .pipe(tap((res) => this.saveSession(res)));
  }

  private saveSession(res: { token: string; user: AuthUser }) {
    localStorage.setItem('token', res.token);
    localStorage.setItem('user', JSON.stringify(res.user));
    this.token.set(res.token);
    this.user.set(res.user);
  }

  login(email: string, password: string) {
    return this.http
      .post<{ token: string; user: AuthUser }>(`${this.api}/login`, { email, password })
      .pipe(
        tap((res) => {
          localStorage.setItem('token', res.token);
          localStorage.setItem('user', JSON.stringify(res.user));
          this.token.set(res.token);
          this.user.set(res.user);
        })
      );
  }

  logout() {
    this.http.post(`${this.api}/logout`, {}).subscribe({ error: () => {} });
    this.clear();
  }

  clear() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.token.set(null);
    this.user.set(null);
    this.router.navigate(['/login']);
  }
}