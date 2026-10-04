import { Component } from '@angular/core';
import  { RouterLink } from '@angular/router'

@Component({
  imports: [RouterLink],
  selector: 'app-header',
  styleUrl: './header.css',
  templateUrl: './header.html',
})
export class Header {
  onNavigate(nome: string) {
    console.log('Você clicou em: ' + nome);
  }
}
