import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { AuthStore } from './auth.store';
import { AuthenticatedUser } from '../domain/model/authenticated-user.entity';
import { AuthenticationPort } from '../domain/ports/authentication.port';
import { authInterceptor } from '../infrastructure/authentication.interceptor';

describe('AuthStore', () => {
  let portSpy: jasmine.SpyObj<AuthenticationPort>;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    portSpy = jasmine.createSpyObj<AuthenticationPort>('AuthenticationPort', [
      'signIn',
      'updatePassword',
      'signUp',
      'confirmAccount',
      'resendCode',
      'cleanTestUsers'
    ]);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthenticationPort, useValue: portSpy },
        AuthStore
      ]
    });
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
  });

  afterEach(() => localStorage.clear());

  it('preserves roles, workspaceId, and security flags on sign-in', () => {
    const store = TestBed.inject(AuthStore);
    portSpy.signIn.and.returnValue(
      of(new AuthenticatedUser(7, 'admin@lab.org', 'admin@lab.org', 'jwt-123', ['ROLE_ADMIN'], 4, true, true, 'AT_RISK', false))
    );

    store.signIn('admin@lab.org', 'secret123');

    expect(store.isAuthenticated()).toBeTrue();
    expect(store.currentUser()?.roles).toEqual(['ROLE_ADMIN']);
    expect(store.currentUser()?.workspaceId).toBe(4);
    expect(store.currentUser()?.atRisk).toBeTrue();
    expect(store.currentUser()?.passwordExpired).toBeTrue();
    expect(JSON.parse(localStorage.getItem('user') || '{}').roles).toEqual(['ROLE_ADMIN']);
  });

  it('enters 2FA challenge step without persisting token when twoFactorRequired is true', () => {
    const store = TestBed.inject(AuthStore);
    portSpy.signIn.and.returnValue(
      of(new AuthenticatedUser(7, 'admin@lab.org', 'admin@lab.org', '', ['ROLE_ADMIN'], undefined, false, false, 'OK', true))
    );

    store.signIn('admin@lab.org', 'secret123');

    expect(store.twoFactorRequired()).toBeTrue();
    expect(store.isAuthenticated()).toBeFalse();
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('maps HTTP 423 lockout and 429 rate-limit errors clearly', () => {
    const store = TestBed.inject(AuthStore);
    portSpy.signIn.and.returnValue(
      throwError(() => ({ status: 423, error: { message: 'Account locked', lockedUntil: '2026-11-26T16:15:00Z' } }))
    );

    store.signIn('admin@lab.org', 'bad');
    expect(store.error()).toContain('Account locked');

    portSpy.signIn.and.returnValue(
      throwError(() => ({ status: 429, error: { message: 'Too many requests' } }))
    );
    store.signIn('admin@lab.org', 'bad');
    expect(store.error()).toBe('Too many requests');
  });

  it('restores roles and security flags from localStorage', () => {
    localStorage.setItem('token', 'saved-jwt');
    localStorage.setItem('user', JSON.stringify({
      id: 3,
      email: 'tech@lab.org',
      fullName: 'Tech',
      token: 'saved-jwt',
      roles: ['ROLE_USER'],
      workspaceId: 9,
      atRisk: true,
      passwordExpired: true,
      securityStatus: 'AT_RISK'
    }));

    const store = TestBed.inject(AuthStore);
    expect(store.isAuthenticated()).toBeTrue();
    expect(store.currentUser()?.roles).toEqual(['ROLE_USER']);
    expect(store.currentUser()?.atRisk).toBeTrue();
  });

  it('navigates to login with confirmed=true and email on direct signUp (confirmed: true)', () => {
    const store = TestBed.inject(AuthStore);
    portSpy.signUp.and.returnValue(
      of({ id: 10, email: 'new@lab.org', fullName: 'New User', roles: ['ROLE_USER'], confirmed: true })
    );

    store.signUp('new@lab.org', 'secret123', 'New User');
    expect(store.error()).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { confirmed: 'true', email: 'new@lab.org' }
    });
  });

  it('navigates to confirm-account when signUp returns confirmed: false', () => {
    const store = TestBed.inject(AuthStore);
    portSpy.signUp.and.returnValue(
      of({ id: 11, email: 'pending@lab.org', fullName: 'Pending User', roles: ['ROLE_USER'], confirmed: false })
    );

    store.signUp('pending@lab.org', 'secret123', 'Pending User');
    expect(store.error()).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/confirm-account'], {
      queryParams: { email: 'pending@lab.org' }
    });
  });

  it('maps HTTP 409 on signUp to duplicate account message', () => {
    const store = TestBed.inject(AuthStore);
    portSpy.signUp.and.returnValue(
      throwError(() => ({ status: 409, error: { message: 'Email already registered' } }))
    );

    store.signUp('dup@lab.org', 'secret123', 'Dup User');
    expect(store.error()).toBe('Email already registered');

    portSpy.signUp.and.returnValue(
      throwError(() => ({ status: 409, error: {} }))
    );
    store.signUp('dup2@lab.org', 'secret123', 'Dup User');
    expect(store.error()).toBe('This email is already registered. Please sign in instead.');
  });

  it('redirects to confirm-account on HTTP 409 with EMAIL_ALREADY_EXISTS_UNCONFIRMED', () => {
    const store = TestBed.inject(AuthStore);
    portSpy.signUp.and.returnValue(
      throwError(() => ({ status: 409, error: { message: 'EMAIL_ALREADY_EXISTS_UNCONFIRMED' } }))
    );

    store.signUp('unconfirmed@lab.org', 'secret123', 'Unconfirmed User');
    expect(store.error()).toBe('This email is already registered but unconfirmed. Redirecting to verification...');
    expect(router.navigate).toHaveBeenCalledWith(['/confirm-account'], { queryParams: { email: 'unconfirmed@lab.org' } });
  });

  it('redirects to confirm-account on HTTP 400 with EMAIL_ALREADY_EXISTS_UNCONFIRMED', () => {
    const store = TestBed.inject(AuthStore);
    portSpy.signUp.and.returnValue(
      throwError(() => ({ status: 400, error: { message: 'EMAIL_ALREADY_EXISTS_UNCONFIRMED' } }))
    );

    store.signUp('unconfirmed400@lab.org', 'secret123', 'Unconfirmed User');
    expect(store.error()).toBe('This email is already registered but unconfirmed. Redirecting to verification...');
    expect(router.navigate).toHaveBeenCalledWith(['/confirm-account'], { queryParams: { email: 'unconfirmed400@lab.org' } });
  });

  it('redirects to confirm-account on HTTP 401 when unconfirmed email is returned', () => {
    const store = TestBed.inject(AuthStore);
    portSpy.signIn.and.returnValue(
      throwError(() => ({ status: 401, error: { message: 'Unconfirmed account', email: 'new@lab.org' } }))
    );

    store.signIn('new@lab.org', 'secret123');
    expect(router.navigate).toHaveBeenCalledWith(['/confirm-account'], { queryParams: { email: 'new@lab.org' } });
  });

  it('clears AuthStore signals and localStorage via interceptor on HTTP 401', () => {
    localStorage.setItem('token', 'saved-jwt');
    localStorage.setItem('user', JSON.stringify({
      id: 3,
      email: 'tech@lab.org',
      fullName: 'Tech',
      token: 'saved-jwt',
      roles: ['ROLE_USER']
    }));

    const store = TestBed.inject(AuthStore);
    const http = TestBed.inject(HttpClient);
    const httpMock = TestBed.inject(HttpTestingController);

    expect(store.isAuthenticated()).toBeTrue();
    http.get('/api/v1/security/status').subscribe({ error: () => {} });
    httpMock.expectOne('/api/v1/security/status').flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(store.isAuthenticated()).toBeFalse();
    expect(store.currentUser()).toBeNull();
    expect(localStorage.getItem('token')).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { sessionExpired: 'true' } });
  });
});
