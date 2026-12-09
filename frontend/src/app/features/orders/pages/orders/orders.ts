import { CurrencyPipe, DatePipe, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { OrderService, PurchaseOrder } from '../../../../shared/services/order';

registerLocaleData(localePt, 'pt-BR');

type StatusPresentation = {
  label: string;
  tone: 'pending' | 'paid' | 'shipping' | 'success' | 'danger';
  step: number;
};

@Component({
  selector: 'app-orders',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './orders.html',
  styleUrl: './orders.css',
})
export class Orders implements OnInit {
  private orderService = inject(OrderService);
  checkoutSuccess = signal(!!inject(Router).getCurrentNavigation()?.extras.state?.['checkoutSuccess']);
  orders = signal<PurchaseOrder[]>([]);
  loading = signal(true);
  error = signal('');
  currentPage = signal(1);
  lastPage = signal(1);
  total = signal(0);
  readonly trackingSteps = ['Pedido recebido', 'Pagamento confirmado'];
  private readonly statuses: Record<string, StatusPresentation> = {
    pendente: { label: 'Aguardando pagamento', tone: 'pending', step: 1 },
    pago: { label: 'Pagamento confirmado', tone: 'paid', step: 2 },
    enviado: { label: 'Disponível na conta', tone: 'success', step: 2 },
    entregue: { label: 'Disponível na conta', tone: 'success', step: 2 },
    cancelado: { label: 'Cancelado', tone: 'danger', step: 0 },
  };

  ngOnInit() {
    this.load();
  }

  load(page = this.currentPage()) {
    if (this.loading() && this.orders().length > 0) return;
    this.loading.set(true);
    this.error.set('');
    this.orderService
      .list(page)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          this.orders.set(response.data);
          this.currentPage.set(response.meta.current_page);
          this.lastPage.set(response.meta.last_page);
          this.total.set(response.meta.total);
        },
        error: () => this.error.set('Não foi possível carregar seus pedidos. Tente novamente.'),
      });
  }

  previousPage() {
    if (!this.loading() && this.currentPage() > 1) this.load(this.currentPage() - 1);
  }

  nextPage() {
    if (!this.loading() && this.currentPage() < this.lastPage()) this.load(this.currentPage() + 1);
  }

  orderNumber(id: number) {
    return `GX-${id.toString().padStart(6, '0')}`;
  }

  status(order: PurchaseOrder): StatusPresentation {
    return this.statuses[order.status.toLocaleLowerCase('pt-BR')] ?? {
      label: 'Em processamento',
      tone: 'pending',
      step: 1,
    };
  }

  paymentConfirmed(order: PurchaseOrder) {
    return ['pago', 'enviado', 'entregue'].includes(order.status.toLocaleLowerCase('pt-BR'));
  }

  itemLabel(count: number) {
    return count === 1 ? '1 item' : `${count} itens`;
  }
}
