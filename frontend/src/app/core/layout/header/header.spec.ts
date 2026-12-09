import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Header } from './header';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { Auth } from '../../services/auth';

describe('Header', () => {
  let component: Header;
  let fixture: ComponentFixture<Header>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows login for guests and profile controls for authenticated users', () => {
    expect(fixture.nativeElement.querySelector('[routerLink="/login"]')).toBeTruthy();
    const auth = TestBed.inject(Auth);
    auth.token.set('token');
    auth.user.set({ id: 1, name: 'Ana Silva', email: 'ana@example.com', role: 'customer' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[routerLink="/login"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('#profile-trigger').textContent).toContain(
      'Ana Silva',
    );
    fixture.nativeElement.querySelector('#profile-trigger').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[routerLink="/perfil"]')).toBeTruthy();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#profile-panel')).toBeNull();
  });

  it('clears the session on logout', () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const auth = TestBed.inject(Auth);
    auth.token.set('token');
    auth.user.set({ id: 1, name: 'Ana', email: 'ana@example.com', role: 'customer' });
    component.logout();
    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.user()).toBeNull();
  });

  it('searches the catalog and exposes useful discovery menus', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();

    const input: HTMLInputElement = fixture.nativeElement.querySelector('#store-search');
    input.value = '  Cyber Quest  ';
    input.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('.header__search').dispatchEvent(new Event('submit'));

    expect(navigate).toHaveBeenCalledWith(['/categorias'], {
      queryParams: { busca: 'Cyber Quest' },
    });

    fixture.nativeElement.querySelector('#explore-trigger').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#explore-menu').textContent).toContain(
      'Catálogo completo',
    );
    expect(fixture.nativeElement.querySelector('#explore-menu').textContent).toContain(
      'Menor preço',
    );

    fixture.nativeElement.querySelector('#recommendations-trigger').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#recommendations-menu').textContent).toContain(
      'Mais vendidos',
    );
    expect(fixture.nativeElement.querySelector('#recommendations-menu').textContent).toContain(
      'Até R$ 50',
    );
  });
});
