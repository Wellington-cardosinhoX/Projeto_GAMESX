import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/services/auth';
import { Notifications } from '../../core/services/notifications';

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './profile.html',
  styleUrls: ['../admin/pages/perfil/perfil.css', './profile.css'],
})
export class Profile implements OnInit, OnDestroy {
  auth = inject(Auth);
  private notifications = inject(Notifications);
  private fb = inject(FormBuilder);
  loading = signal(true);
  loadError = signal(false);
  saving = signal(false);
  error = signal('');
  success = signal('');
  preview = signal<string | null>(null);
  private photo: File | null = null;
  private objectUrl: string | null = null;
  private removePhoto = false;
  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100), Validators.pattern(/\S/)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    current_password: [''],
    password: ['', Validators.minLength(8)],
    password_confirmation: [''],
  });

  ngOnInit() {
    this.load();
  }
  load() {
    this.loading.set(true);
    this.loadError.set(false);
    this.auth.refreshUser().subscribe({
      next: (user) => {
        this.form.patchValue({ name: user.name, email: user.email });
        this.preview.set(user.avatar_url ?? null);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set(true);
      },
    });
  }
  initials() {
    return (this.auth.user()?.name ?? 'U')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  }
  selectPhoto(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.success.set('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) {
      this.error.set('Escolha uma imagem JPG, PNG ou WebP de até 1 MB.');
      return;
    }
    this.releasePreview();
    this.objectUrl = URL.createObjectURL(file);
    this.photo = file;
    this.removePhoto = false;
    this.preview.set(this.objectUrl);
    this.error.set('');
  }
  removeAvatar() {
    this.releasePreview();
    this.photo = null;
    this.removePhoto = true;
    this.preview.set(null);
    this.success.set('');
  }
  save() {
    if (this.saving() || this.loading() || this.loadError()) return;
    this.error.set('');
    this.success.set('');
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.error.set('Revise os campos destacados antes de salvar.');
      return;
    }
    const values = this.form.getRawValue();
    if (values.password && !values.current_password) {
      this.error.set('Informe sua senha atual para definir uma nova senha.');
      return;
    }
    if (values.password !== values.password_confirmation) {
      this.error.set('A confirmação da nova senha não confere.');
      return;
    }
    const data = new FormData();
    data.append('name', values.name.trim());
    data.append('email', values.email.trim());
    if (values.password) {
      data.append('password', values.password);
      data.append('password_confirmation', values.password_confirmation);
      data.append('current_password', values.current_password);
    }
    if (this.photo) data.append('avatar', this.photo);
    if (this.removePhoto) data.append('remove_avatar', '1');
    this.saving.set(true);
    this.auth.updateProfile(data).subscribe({
      next: (user) => {
        this.saving.set(false);
        this.releasePreview();
        this.photo = null;
        this.removePhoto = false;
        this.preview.set(user.avatar_url ?? null);
        this.form.reset({
          name: user.name,
          email: user.email,
          current_password: '',
          password: '',
          password_confirmation: '',
        });
        this.success.set('Perfil atualizado com sucesso!');
        this.notifications.load().subscribe({ error: () => {} });
      },
      error: (err) => {
        this.saving.set(false);
        const errors = err.error?.errors;
        this.error.set(
          errors?.current_password
            ? 'A senha atual está incorreta.'
            : errors?.email
              ? 'Este e-mail é inválido ou já está em uso.'
              : errors?.avatar
                ? 'A imagem não é válida. Use JPG, PNG ou WebP de até 1 MB.'
                : 'Não foi possível salvar o perfil. Confira os dados e tente novamente.',
        );
      },
    });
  }
  private releasePreview() {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
  }
  ngOnDestroy() {
    this.releasePreview();
  }
}
