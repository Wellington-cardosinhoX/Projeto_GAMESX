import { Routes } from '@angular/router';
import { Home } from './features/home/pages/home/home';
import { MainLayout } from './core/layout/main-layout/main-layout';
import { AuthLayout } from './core/layout/auth-layout/auth-layout';
import { AdminLayout } from './core/layout/admin-layout/admin-layout';
import { Category } from './features/categories/pages/categories/categories';
import { Sobre } from './features/sobre/pages/sobre/sobre'
import { Ajuda } from './features/ajuda/pages/ajuda/ajuda'
import { HELP_TOPICS } from './features/ajuda/pages/topic/help-topics';
import { Login } from './features/auth/pages/login/login';
import { Register } from './features/auth/pages/register/register';
import { Dashboard } from './features/admin/pages/dashboard/dashboard';
import { Produtos } from './features/admin/pages/produtos/produtos';
import { Categorias } from './features/admin/pages/categorias/categorias';
import { adminGuard } from './core/guards/admin-guard';
import { authGuard } from './core/guards/auth-guard';


export const routes: Routes = [
  {
    path: 'admin',
    component: AdminLayout,
    canActivate: [adminGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: Dashboard },
      { path: 'produtos', component: Produtos },
      { path: 'categorias', component: Categorias },
      { path: 'usuarios', loadComponent: () => import('./features/admin/pages/usuarios/usuarios').then(m => m.Usuarios) },
      { path: 'perfil', loadComponent: () => import('./features/admin/pages/perfil/perfil').then(m => m.Perfil) },
    ],
  },
  {
    path: '',
    component: MainLayout,
    children: [
      { path: '', component: Home },
      { path: 'categorias', component: Category },
      { path: 'jogos/:id', loadComponent: () => import('./features/categories/pages/game-details/game-details').then(m => m.GameDetails) },
      { path: 'sobre', component: Sobre },
      { path: 'ajuda', component: Ajuda },
      ...HELP_TOPICS.map(topic => ({
        path: `ajuda/${topic.slug}`,
        title: `${topic.title} | Ajuda GamesX`,
        data: { topic },
        loadComponent: () => import('./features/ajuda/pages/topic/topic').then(m => m.HelpTopicPage),
      })),
      { path: 'perfil', canActivate: [authGuard], loadComponent: () => import('./features/profile/profile').then(m => m.Profile) },
      { path: 'pedidos', canActivate: [authGuard], loadComponent: () => import('./features/orders/pages/orders/orders').then(m => m.Orders) },
      { path: 'carrinho', canActivate: [authGuard], loadComponent: () => import('./features/cart/pages/cart/cart').then(m => m.Cart) },
      { path: 'checkout', canActivate: [authGuard], loadComponent: () => import('./features/checkout/pages/checkout/checkout').then(m => m.Checkout) },
    ],
  },
  {
    path: '',
    component: AuthLayout,
    children: [
      { path: 'login', component: Login },
      { path: 'cadastro', component: Register },
    ],
  },

  { path: '**', redirectTo: '' },
];
