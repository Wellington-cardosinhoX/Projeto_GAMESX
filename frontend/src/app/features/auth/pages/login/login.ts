import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth } from '../../../../core/services/auth';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private auth = inject(Auth);
  private router = inject(Router);

  email = '';
  password = '';
  erro = '';
  carregando = false;
  mostrarSenha = false;

  efetuarLogin() {
    this.erro = '';
    this.carregando = true;

    this.auth.login(this.email, this.password).subscribe({
      next: () => {
        this.carregando = false;
        this.router.navigate([this.auth.isAdmin() ? '/admin' : '/']);
      },
      error: (err) => {
        this.carregando = false;
        this.erro = err.error?.message ?? 'Não foi possível entrar. Tente novamente.';
      },
    });
  }
}