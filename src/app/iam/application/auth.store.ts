import { inject, Injectable, signal, DestroyRef } from '@angular/core';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs/operators';
import { timeout } from 'rxjs';
import { AuthenticatedUser } from '../domain/model/authenticated-user.entity';
import { AuthenticationPort } from '../domain/ports/authentication.port';

@Injectable({
  providedIn: 'root'
})
export class AuthStore {
  private readonly authPort = inject(AuthenticationPort);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly currentUserSignal = signal<AuthenticatedUser | null>(null);
  private readonly isAuthenticatedSignal = signal<boolean>(false);
  private readonly loadingSignal = signal<boolean>(false);
  private readonly errorSignal = signal<string | null>(null);
  private readonly twoFactorRequiredSignal = signal<boolean>(false);

  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isAuthenticated = this.isAuthenticatedSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();
  readonly twoFactorRequired = this.twoFactorRequiredSignal.asReadonly();

  constructor() {
    this.checkStoredSession();
  }

  signIn(email: string, password: string, totpCode?: string, backupCode?: string): void {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    this.authPort.signIn(email, password, totpCode, backupCode).pipe(
      timeout(45000),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loadingSignal.set(false))
    ).subscribe({
      next: (user) => {
        if (user.twoFactorRequired && !user.token) {
          this.twoFactorRequiredSignal.set(true);
          return;
        }
        this.twoFactorRequiredSignal.set(false);
        this.persistUser(user);
        this.router.navigate(['/']);
      },
      error: (err) => {
        this.errorSignal.set(this.mapSignInError(err, email));
      }
    });
  }

  resetTwoFactor(): void {
    this.twoFactorRequiredSignal.set(false);
    this.errorSignal.set(null);
  }

  signUp(email: string, password: string, fullName: string): void {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    this.authPort.signUp(email, password, fullName).pipe(
      timeout(45000),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loadingSignal.set(false))
    ).subscribe({
      next: (res) => {
        if (res?.confirmed === false) {
          this.router.navigate(['/confirm-account'], { queryParams: { email } });
          return;
        }
        this.router.navigate(['/login'], { queryParams: { confirmed: 'true', email } });
      },
      error: (err) => {
        let errorMsg = 'Failed to register account. Please try again.';
        if (err.name === 'TimeoutError') {
          errorMsg = 'Connection timed out. Please try again.';
        } else if ((err.status === 409 || err.status === 400) && err.error?.message === 'EMAIL_ALREADY_EXISTS_UNCONFIRMED') {
          errorMsg = 'This email is already registered but unconfirmed. Redirecting to verification...';
          this.router.navigate(['/confirm-account'], { queryParams: { email } });
        } else if (err.status === 409) {
          errorMsg = err.error?.message || 'This email is already registered. Please sign in instead.';
        } else if (err.status === 400) {
          errorMsg = err.error?.message === 'EMAIL_ALREADY_EXISTS'
            ? 'This email is already registered. Please sign in instead.'
            : err.error?.message || 'Email already registered or invalid invitation.';
        } else if (err.status === 0) {
          errorMsg = 'Cannot connect to the authorization server.';
        }
        this.errorSignal.set(errorMsg);
      }
    });
  }

  cleanTestUsers(onSuccess: () => void): void {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    this.authPort.cleanTestUsers().pipe(
      timeout(45000),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loadingSignal.set(false))
    ).subscribe({
      next: () => onSuccess(),
      error: () => this.errorSignal.set('Failed to clear test users. Please try again.')
    });
  }

  confirmAccount(email: string, code: string, onSuccess: () => void): void {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    this.authPort.confirmAccount(email, code).pipe(
      timeout(45000),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loadingSignal.set(false))
    ).subscribe({
      next: () => onSuccess(),
      error: (err) => {
        let errorMsg = 'Invalid verification code. Please try again.';
        if (err.name === 'TimeoutError') {
          errorMsg = 'Connection timed out. Please try again.';
        } else if (err.status === 400) {
          errorMsg = err.error?.message || 'Invalid or expired confirmation code.';
        } else if (err.status === 0) {
          errorMsg = 'Cannot connect to the authorization server.';
        }
        this.errorSignal.set(errorMsg);
      }
    });
  }

  resendCode(email: string, onSuccess: () => void): void {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    this.authPort.resendCode(email).pipe(
      timeout(45000),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loadingSignal.set(false))
    ).subscribe({
      next: () => onSuccess(),
      error: (err) => {
        let errorMsg = 'Failed to resend verification code. Please try again.';
        if (err.name === 'TimeoutError') {
          errorMsg = 'Connection timed out. Please try again.';
        } else if (err.status === 0) {
          errorMsg = 'Cannot connect to the authorization server.';
        }
        this.errorSignal.set(errorMsg);
      }
    });
  }

  clearSession(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.currentUserSignal.set(null);
    this.isAuthenticatedSignal.set(false);
    this.twoFactorRequiredSignal.set(false);
    this.errorSignal.set(null);
  }

  signOut(): void {
    this.clearSession();
    this.router.navigate(['/login']);
  }

  checkStoredSession(): void {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');

    if (token && userStr) {
      try {
        const u = JSON.parse(userStr);
        const user = new AuthenticatedUser(
          u.id,
          u.email,
          u.fullName,
          u.token || token,
          Array.isArray(u.roles) ? u.roles : [],
          u.workspaceId,
          Boolean(u.atRisk),
          Boolean(u.passwordExpired),
          u.securityStatus ?? 'OK',
          false
        );
        this.currentUserSignal.set(user);
        this.isAuthenticatedSignal.set(true);
      } catch {
        this.signOut();
      }
    }
  }

  updatePassword(currentPassword: string, newPassword: string) {
    return this.authPort.updatePassword(currentPassword, newPassword);
  }

  updateCurrentUserDetails(email: string, fullName: string): void {
    const user = this.currentUserSignal();
    if (user) {
      this.persistUser(new AuthenticatedUser(
        user.id,
        email,
        fullName,
        user.token,
        user.roles,
        user.workspaceId,
        user.atRisk,
        user.passwordExpired,
        user.securityStatus
      ));
    }
  }

  updateSecurityFlags(atRisk: boolean, passwordExpired: boolean, securityStatus: string): void {
    const user = this.currentUserSignal();
    if (user) {
      this.persistUser(new AuthenticatedUser(
        user.id,
        user.email,
        user.fullName,
        user.token,
        user.roles,
        user.workspaceId,
        atRisk,
        passwordExpired,
        securityStatus
      ));
    }
  }

  private persistUser(user: AuthenticatedUser): void {
    localStorage.setItem('token', user.token);
    localStorage.setItem('user', JSON.stringify(user));
    this.currentUserSignal.set(user);
    this.isAuthenticatedSignal.set(true);
  }

  private mapSignInError(err: any, email: string): string {
    if (err.name === 'TimeoutError') {
      return 'Connection timed out. Please try again.';
    }
    if (err.status === 423) {
      const until = err.error?.lockedUntil ? new Date(err.error.lockedUntil).toLocaleTimeString() : '';
      if (err.error?.message) {
        return until ? `${err.error.message} (${until})` : err.error.message;
      }
      return until
        ? `Account temporarily locked due to failed attempts. Try again after ${until}.`
        : 'Account temporarily locked due to failed attempts. Please wait and try again.';
    }
    if (err.status === 429) {
      return err.error?.message || 'Too many sign-in attempts. Please wait a moment and try again.';
    }
    const msg = typeof err.error?.message === 'string' ? err.error.message : '';
    const isUnconfirmed =
      err.error?.message === 'ACCOUNT_NOT_CONFIRMED' ||
      Boolean(err.error?.email) ||
      (!msg.toLowerCase().includes('incorrect password') && msg.toLowerCase().includes('unconfirmed')) ||
      msg.toLowerCase().includes('not confirmed');
    if ((err.status === 401 || err.status === 403) && isUnconfirmed) {
      const targetEmail = err.error?.email || email;
      this.router.navigate(['/confirm-account'], { queryParams: { email: targetEmail } });
      return 'Your account is not confirmed yet. Redirecting to verification...';
    }
    if (err.status === 400 || err.status === 401) {
      if (this.twoFactorRequiredSignal()) {
        return err.error?.message || 'Invalid verification or backup code.';
      }
      return 'Incorrect email/username or password.';
    }
    if (err.status === 0) {
      return 'Cannot connect to the authorization server.';
    }
    return err.error?.message || 'Invalid credentials. Please try again.';
  }
}
