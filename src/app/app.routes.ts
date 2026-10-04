import { Routes } from '@angular/router';
import { Home } from './features/home/pages/home/home';
import { Category } from './features/categories/pages/categories/categories'

export const routes: Routes = [
    { path: '', component: Home },
    { path: 'categorias', component: Category }
];
