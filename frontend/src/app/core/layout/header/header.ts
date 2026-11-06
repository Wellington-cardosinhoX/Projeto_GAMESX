import { Component, ElementRef, HostListener, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Auth } from '../../services/auth';
import { Notifications } from '../../services/notifications';
import { CartService } from '../../../shared/services/cart';

@Component({
  imports: [RouterLink, RouterLinkActive, DatePipe],
  selector: 'app-header',
  styleUrl: './header.css',
  templateUrl: './header.html',
})
export class Header implements OnInit {
  auth = inject(Auth);
  notifications = inject(Notifications);
  cart = inject(CartService);
  private element = inject(ElementRef);
  open = signal<'profile' | 'notifications' | null>(null);
  notificationError = signal('');
  loading = signal(false);
  marking = signal(false);
  ngOnInit() {
    if (this.auth.isLoggedIn()) {
      this.auth.refreshUser().subscribe({ error: () => {} });
      this.loadNotifications();
      this.cart.load().subscribe({ error: () => {} });
    }
  }
  initials() {
    return (this.auth.user()?.name ?? 'Usuário')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  }
  toggle(panel: 'profile' | 'notifications') {
    this.open.set(this.open() === panel ? null : panel);
    if (this.open() === 'notifications') this.loadNotifications();
  }
  loadNotifications() {
    this.loading.set(true);
    this.notificationError.set('');
    this.notifications.load().subscribe({
      next: () => this.loading.set(false),
      error: () => {
        this.loading.set(false);
        this.notificationError.set('Não foi possível carregar as notificações.');
      },
    });
  }
  markRead() {
    this.marking.set(true);
    this.notifications.markAllRead().subscribe({
      next: () => this.marking.set(false),
      error: () => {
        this.marking.set(false);
        this.notificationError.set('Não foi possível marcar as notificações como lidas.');
      },
    });
  }
  logout() {
    this.open.set(null);
    this.notifications.clear();
    this.auth.logout();
  }
  @HostListener('document:click', ['$event'])
  closeOutside(event: MouseEvent) {
    if (!(event.target instanceof Element) || !event.target.closest('.account-popover'))
      this.open.set(null);
  }
  @HostListener('document:keydown.escape')
  closeEscape() {
    const panel = this.open();
    this.open.set(null);
    if (panel) this.element.nativeElement.querySelector(`#${panel}-trigger`)?.focus();
  }
  @HostListener('focusout', ['$event'])
  closeOnBlur(event: FocusEvent) {
    if (event.relatedTarget && !this.element.nativeElement.contains(event.relatedTarget))
      this.open.set(null);
  }
}
