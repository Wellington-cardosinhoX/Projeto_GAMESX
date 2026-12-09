import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface AdminProfile {
  id: number;
  name: string;
  display_name: string | null;
  email: string;
  phone: string | null;
  role: string;
  avatar_url: string | null;
}

@Component({
  selector: 'app-perfil',
  imports: [FormsModule],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css',
})
export class Perfil {
  private http = inject(HttpClient);
  private api = 'http://localhost:8000/api/admin/profile';

  profile = signal<AdminProfile | null>(null);
  form = { name: '', display_name: '', email: '', phone: '' };
  loading = signal(true);
  saving = signal(false);
  savingPassword = signal(false);
  error = signal('');
  success = signal('');
  currentPassword = '';
  newPassword = '';
  passwordConfirmation = '';

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.http.get<AdminProfile>(this.api).subscribe({
      next: (profile) => {
        this.profile.set(profile);
        this.form = {
          name: profile.name,
          display_name: profile.display_name ?? '',
          email: profile.email,
          phone: profile.phone ?? '',
        };
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Não foi possível carregar seu perfil. Tente novamente.');
        this.loading.set(false);
      },
    });
  }

  saveProfile(): void {
    if (!this.profile() || this.saving()) return;

    this.saving.set(true);
    this.error.set('');
    this.success.set('');

    this.http.patch<AdminProfile>(this.api, this.form).subscribe({
      next: (updated) => {
        this.profile.set(updated);
        this.success.set('Informações salvas com sucesso.');
        this.saving.set(false);
      },
      error: (response) => {
        this.error.set(response.error?.message ?? 'Não foi possível salvar as informações. Confira os campos e tente novamente.');
        this.saving.set(false);
      },
    });
  }

  updatePassword(): void {
    if (this.savingPassword()) return;
    this.savingPassword.set(true);
    this.error.set('');
    this.success.set('');

    this.http.put<{ message: string }>(`${this.api}/password`, {
      current_password: this.currentPassword,
      password: this.newPassword,
      password_confirmation: this.passwordConfirmation,
    }).subscribe({
      next: (result) => {
        this.currentPassword = '';
        this.newPassword = '';
        this.passwordConfirmation = '';
        this.success.set(result.message);
        this.savingPassword.set(false);
      },
      error: (response) => {
        this.error.set(response.error?.message ?? 'Não foi possível atualizar a senha. Confira os dados e tente novamente.');
        this.savingPassword.set(false);
      },
    });
  }

}
