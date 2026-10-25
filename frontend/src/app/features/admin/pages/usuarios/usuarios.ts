import { Component, ElementRef, LOCALE_ID, ViewChild, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { Auth } from '../../../../core/services/auth';
import { AdminUser, AdminUsersService, UserForm } from '../../../../shared/services/admin-users';

registerLocaleData(localePt, 'pt-BR');

@Component({
  selector: 'app-usuarios',
  imports: [FormsModule, CurrencyPipe, DatePipe],
  providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.css',
})
export class Usuarios {
  private service = inject(AdminUsersService);
  readonly currentUser = inject(Auth).user;
  @ViewChild('editor') editor?: ElementRef<HTMLDialogElement>;
  @ViewChild('confirmation') confirmation?: ElementRef<HTMLDialogElement>;
  users = signal<AdminUser[]>([]);
  loading = signal(false);
  saving = signal(false);
  error = signal('');
  feedback = signal('');
  formError = signal('');
  errors = signal<Record<string, string[]>>({});
  page = 1;
  lastPage = 1;
  total = 0;
  search = '';
  status = '';
  role = '';
  editing: AdminUser | null = null;
  selected: AdminUser | null = null;
  form: UserForm = this.emptyForm();

  constructor() { this.load(); }

  private emptyForm(): UserForm {
    return { name: '', email: '', role: 'customer', status: 'ativo', password: '', password_confirmation: '' };
  }

  load(page = 1) {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.service.list(this.search.trim(), this.status, this.role, page)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: result => {
          this.users.set(result.data);
          this.page = result.current_page;
          this.lastPage = result.last_page;
          this.total = result.total;
        },
        error: () => this.error.set('Não foi possível carregar os usuários. Verifique a conexão com a API e tente novamente.'),
      });
  }

  initials(name: string) {
    return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  }

  openEditor(user: AdminUser | null = null) {
    this.editing = user;
    this.form = user
      ? { name: user.name, email: user.email, role: user.role, status: user.status, password: '', password_confirmation: '' }
      : this.emptyForm();
    this.errors.set({});
    this.formError.set('');
    this.editor?.nativeElement.showModal();
  }

  closeEditor() {
    if (!this.saving()) this.editor?.nativeElement.close();
  }

  save() {
    if (this.saving()) return;
    this.saving.set(true);
    this.formError.set('');
    this.errors.set({});
    const payload = { ...this.form };
    if (this.editing && !payload.password) {
      delete payload.password;
      delete payload.password_confirmation;
    }
    const request = this.editing
      ? this.service.update(this.editing.id, payload)
      : this.service.create(payload);
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.editor?.nativeElement.close();
        this.feedback.set(this.editing ? 'Usuário atualizado.' : 'Usuário cadastrado.');
        this.load(this.editing ? this.page : 1);
      },
      error: (err: HttpErrorResponse) => {
        this.errors.set(err.error?.errors ?? {});
        this.formError.set(err.error?.message ?? 'Não foi possível salvar o usuário. Tente novamente.');
      },
    });
  }

  askStatus(user: AdminUser) {
    this.selected = user;
    this.formError.set('');
    this.confirmation?.nativeElement.showModal();
  }

  closeConfirmation() {
    if (!this.saving()) this.confirmation?.nativeElement.close();
  }

  changeStatus() {
    const user = this.selected;
    if (!user || this.saving()) return;
    this.saving.set(true);
    this.formError.set('');
    this.service.update(user.id, { status: user.status === 'ativo' ? 'bloqueado' : 'ativo' })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.confirmation?.nativeElement.close();
          this.feedback.set(user.status === 'ativo' ? 'Usuário desativado.' : 'Usuário ativado.');
          this.load(this.page);
        },
        error: (err: HttpErrorResponse) => this.formError.set(err.error?.message ?? 'Não foi possível alterar o status.'),
      });
  }
}
