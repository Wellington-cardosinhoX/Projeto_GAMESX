import { Routes } from '@angular/router';
import { Home } from './features/home/pages/home/home';
import { MainLayout } from './core/layout/main-layout/main-layout';
import { AuthLayout } from './core/layout/auth-layout/auth-layout';
import { Category } from './features/categories/pages/categories/categories';
import { Sobre } from './features/sobre/pages/sobre/sobre'
import { Login } from './features/auth/pages/login/login';
import { Register } from './features/auth/pages/register/register';

export const routes: Routes = [
    {
        path: '',
        component: MainLayout,
        children: [
        { path: '', component: Home },
        { path: 'categorias', component: Category },
        { path: 'sobre', component: Sobre}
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
];
