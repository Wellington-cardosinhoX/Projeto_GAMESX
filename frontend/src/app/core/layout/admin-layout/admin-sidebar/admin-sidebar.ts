import { Component, inject } from '@angular/core';
import { Auth } from '../../../services/auth';
import { RouterLink, RouterLinkActive } from '@angular/router'


@Component({
  imports: [RouterLink, RouterLinkActive],
  selector: 'app-admin-sidebar',
  styleUrl: './admin-sidebar.css',
  templateUrl: './admin-sidebar.html',
})
export class AdminSidebar {
  private auth = inject(Auth);

  logout() {
    this.auth.logout();
  }
}
