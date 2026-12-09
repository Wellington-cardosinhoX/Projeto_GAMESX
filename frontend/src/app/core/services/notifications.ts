import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs';

export interface UserNotification {
  id: string;
  data: { title: string; message: string };
  read_at: string | null;
  created_at: string;
}

@Injectable({ providedIn: 'root' })
export class Notifications {
  private http = inject(HttpClient);
  private api = 'http://localhost:8000/api/notifications';
  items = signal<UserNotification[]>([]);
  unread = signal(0);
  load() {
    return this.http.get<{ items: UserNotification[]; unread_count: number }>(this.api).pipe(
      tap((result) => {
        this.items.set(result.items);
        this.unread.set(result.unread_count);
      }),
    );
  }
  markAllRead() {
    return this.http.patch(`${this.api}/read`, {}).pipe(
      tap(() => {
        this.unread.set(0);
        this.items.update((items) =>
          items.map((item) => ({ ...item, read_at: item.read_at ?? new Date().toISOString() })),
        );
      }),
    );
  }
  clear() {
    this.items.set([]);
    this.unread.set(0);
  }
}
