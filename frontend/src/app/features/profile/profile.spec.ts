import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Profile } from './profile';
import { Auth } from '../../core/services/auth';

describe('Profile', () => {
  const user = {
    id: 1,
    name: 'Ana Silva',
    email: 'ana@example.com',
    role: 'customer',
    avatar_url: null,
  };
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [Profile],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
  });

  function setup() {
    const fixture = TestBed.createComponent(Profile);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8000/api/me').flush(user);
    fixture.detectChanges();
    return { component: fixture.componentInstance, http };
  }

  it('loads saved details and updates both the server and session', () => {
    const { component, http } = setup();
    expect(component.form.controls.name.value).toBe('Ana Silva');
    component.form.controls.name.setValue('Ana Souza');
    component.save();
    const request = http.expectOne('http://localhost:8000/api/profile');
    expect(request.request.body.get('name')).toBe('Ana Souza');
    expect(request.request.body.has('password')).toBe(false);
    request.flush({ ...user, name: 'Ana Souza' });
    http.expectOne('http://localhost:8000/api/notifications').flush({ items: [], unread_count: 0 });
    expect(TestBed.inject(Auth).user()?.name).toBe('Ana Souza');
    expect(component.success()).toContain('sucesso');
    expect(component.saving()).toBe(false);
  });

  it('requires current password and matching confirmation before sending a new password', () => {
    const { component, http } = setup();
    component.form.patchValue({ password: 'newpassword', password_confirmation: 'newpassword' });
    component.save();
    expect(component.error()).toContain('senha atual');
    component.form.patchValue({ current_password: 'password', password_confirmation: 'different' });
    component.save();
    expect(component.error()).toContain('não confere');
    http.expectNone('http://localhost:8000/api/profile');
  });

  it('preserves the form and explains server validation errors', () => {
    const { component, http } = setup();
    component.form.controls.email.setValue('taken@example.com');
    component.save();
    http
      .expectOne('http://localhost:8000/api/profile')
      .flush({ errors: { email: ['Taken'] } }, { status: 422, statusText: 'Unprocessable' });
    expect(component.error()).toContain('já está em uso');
    expect(component.form.controls.email.value).toBe('taken@example.com');
    expect(component.saving()).toBe(false);
  });
});
