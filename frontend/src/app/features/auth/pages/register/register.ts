import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth } from '../../../../core/services/auth';

@Component({
  selector: 'app-register',
  imports: [FormsModule],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register {
  private auth = inject(Auth);
  private router = inject(Router);

  name = '';
  email = '';
  password = '';
  passwordConfirmation = '';
  erros: Record<string, string[]> = {};
  erroGeral = '';
  carregando = false;
  mostrarSenha = false;

  efetuarCadastro() {
    this.erros = {};
    this.erroGeral = '';

    if (this.password !== this.passwordConfirmation) {
      this.erros = { password: ['As senhas não conferem.'] };
      return;
    }

    this.carregando = true;
    this.auth
      .register(this.name, this.email, this.password, this.passwordConfirmation)
      .subscribe({
        next: () => {
          this.carregando = false;
          this.router.navigate(['/login']);
        },
        error: (err) => {
          this.carregando = false;
          this.erros = err.error?.errors ?? {};
          this.erroGeral = err.error?.errors ? '' : (err.error?.message ?? 'Erro ao cadastrar.');
        },
      });
  }
}