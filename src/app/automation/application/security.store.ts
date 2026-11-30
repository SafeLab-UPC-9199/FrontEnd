import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs/operators';
import { TranslateService } from '@ngx-translate/core';
import { AuthStore } from '../../iam/application/auth.store';
import {
  AuditTrailEntryDto,
  SecurityService,
  SecuritySessionDto,
  SecurityStatusDto,
  TwoFactorSetupDto
} from '../infrastructure/security.service';

@Injectable({ providedIn: 'root' })
export class SecurityStore {
  private readonly securityService = inject(SecurityService);
  private readonly authStore = inject(AuthStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly translate = inject(TranslateService, { optional: true });

  private readonly statusSignal = signal<SecurityStatusDto | null>(null);
  private readonly statusLoadingSignal = signal(false);
  private readonly statusErrorSignal = signal<string | null>(null);

  private readonly setupDataSignal = signal<TwoFactorSetupDto | null>(null);
  private readonly backupCodesSignal = signal<string[] | null>(null);
  private readonly twoFactorLoadingSignal = signal(false);
  private readonly twoFactorErrorSignal = signal<string | null>(null);

  private readonly sessionsSignal = signal<SecuritySessionDto[]>([]);
  private readonly sessionsLoadingSignal = signal(false);
  private readonly sessionsErrorSignal = signal<string | null>(null);
  private readonly revokingSessionIdSignal = signal<string | null>(null);

  private readonly auditTrailsSignal = signal<AuditTrailEntryDto[]>([]);
  private readonly auditLoadingSignal = signal(false);
  private readonly auditErrorSignal = signal<string | null>(null);

  readonly status = this.statusSignal.asReadonly();
  readonly statusLoading = this.statusLoadingSignal.asReadonly();
  readonly statusError = this.statusErrorSignal.asReadonly();

  readonly setupData = this.setupDataSignal.asReadonly();
  readonly backupCodes = this.backupCodesSignal.asReadonly();
  readonly twoFactorLoading = this.twoFactorLoadingSignal.asReadonly();
  readonly twoFactorError = this.twoFactorErrorSignal.asReadonly();

  readonly sessions = this.sessionsSignal.asReadonly();
  readonly sessionsLoading = this.sessionsLoadingSignal.asReadonly();
  readonly sessionsError = this.sessionsErrorSignal.asReadonly();
  readonly revokingSessionId = this.revokingSessionIdSignal.asReadonly();

  readonly auditTrails = this.auditTrailsSignal.asReadonly();
  readonly auditLoading = this.auditLoadingSignal.asReadonly();
  readonly auditError = this.auditErrorSignal.asReadonly();

  loadAll(): void {
    this.loadStatus();
    this.loadSessions();
    this.loadAuditTrails();
  }

  loadStatus(): void {
    this.statusLoadingSignal.set(true);
    this.statusErrorSignal.set(null);
    this.securityService.getStatus().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.statusLoadingSignal.set(false))
    ).subscribe({
      next: status => {
        this.statusSignal.set(status);
        this.authStore.updateSecurityFlags(status.atRisk, status.passwordExpired, status.securityStatus);
      },
      error: err => {
        this.statusErrorSignal.set(err.error?.message || this.t('settingsPage.securityAccess.statusLoadError', 'Unable to load account security status.'));
      }
    });
  }

  loadSessions(): void {
    this.sessionsLoadingSignal.set(true);
    this.sessionsErrorSignal.set(null);
    this.securityService.getSessions().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.sessionsLoadingSignal.set(false))
    ).subscribe({
      next: sessions => this.sessionsSignal.set(sessions ?? []),
      error: err => {
        this.sessionsErrorSignal.set(err.error?.message || this.t('settingsPage.securityAccess.sessionsLoadError', 'Unable to load active sessions.'));
      }
    });
  }

  loadAuditTrails(): void {
    this.auditLoadingSignal.set(true);
    this.auditErrorSignal.set(null);
    const email = this.authStore.currentUser()?.email;
    this.securityService.getAuditTrails(email).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.auditLoadingSignal.set(false))
    ).subscribe({
      next: entries => {
        const sorted = [...(entries ?? [])].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        this.auditTrailsSignal.set(sorted);
      },
      error: err => {
        this.auditErrorSignal.set(err.error?.message || this.t('settingsPage.securityAccess.historyLoadError', 'Unable to load security history.'));
      }
    });
  }

  startTwoFactorSetup(): void {
    this.twoFactorLoadingSignal.set(true);
    this.twoFactorErrorSignal.set(null);
    this.backupCodesSignal.set(null);
    this.securityService.setupTwoFactor().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.twoFactorLoadingSignal.set(false))
    ).subscribe({
      next: data => this.setupDataSignal.set(data),
      error: err => {
        this.twoFactorErrorSignal.set(err.error?.message || this.t('settingsPage.securityAccess.setup2faError', 'Failed to initiate 2FA setup.'));
      }
    });
  }

  cancelTwoFactorSetup(): void {
    this.setupDataSignal.set(null);
    this.twoFactorErrorSignal.set(null);
  }

  enableTwoFactor(code: string, onSuccess?: () => void): void {
    this.twoFactorLoadingSignal.set(true);
    this.twoFactorErrorSignal.set(null);
    this.securityService.enableTwoFactor(code).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.twoFactorLoadingSignal.set(false))
    ).subscribe({
      next: res => {
        this.setupDataSignal.set(null);
        this.backupCodesSignal.set(res.backupCodes ?? []);
        this.loadStatus();
        this.loadAuditTrails();
        onSuccess?.();
      },
      error: err => {
        this.twoFactorErrorSignal.set(err.error?.message || this.t('settingsPage.securityAccess.invalidVerificationCode', 'Invalid verification code.'));
      }
    });
  }

  disableTwoFactor(payload: { password?: string; code?: string }, onSuccess?: () => void): void {
    this.twoFactorLoadingSignal.set(true);
    this.twoFactorErrorSignal.set(null);
    this.securityService.disableTwoFactor(payload).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.twoFactorLoadingSignal.set(false))
    ).subscribe({
      next: () => {
        this.setupDataSignal.set(null);
        this.backupCodesSignal.set(null);
        this.loadStatus();
        this.loadAuditTrails();
        onSuccess?.();
      },
      error: err => {
        this.twoFactorErrorSignal.set(err.error?.message || this.t('settingsPage.securityAccess.disable2faError', 'Unable to disable 2FA.'));
      }
    });
  }

  regenerateBackupCodes(onSuccess?: () => void): void {
    this.twoFactorLoadingSignal.set(true);
    this.twoFactorErrorSignal.set(null);
    this.securityService.regenerateBackupCodes().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.twoFactorLoadingSignal.set(false))
    ).subscribe({
      next: res => {
        this.backupCodesSignal.set(res.backupCodes ?? []);
        this.loadAuditTrails();
        onSuccess?.();
      },
      error: err => {
        this.twoFactorErrorSignal.set(err.error?.message || this.t('settingsPage.securityAccess.regenerateBackupCodesError', 'Unable to regenerate backup codes.'));
      }
    });
  }

  clearBackupCodes(): void {
    this.backupCodesSignal.set(null);
  }

  revokeSession(session: SecuritySessionDto, onSuccess?: () => void): void {
    this.revokingSessionIdSignal.set(session.sessionId);
    this.sessionsErrorSignal.set(null);
    this.securityService.revokeSession(session.sessionId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.revokingSessionIdSignal.set(null))
    ).subscribe({
      next: () => {
        if (session.current) {
          this.authStore.signOut();
          return;
        }
        this.sessionsSignal.update(items => items.filter(s => s.sessionId !== session.sessionId));
        this.loadStatus();
        this.loadAuditTrails();
        onSuccess?.();
      },
      error: err => {
        this.sessionsErrorSignal.set(err.error?.message || this.t('settingsPage.securityAccess.revokeSessionError', 'Failed to revoke session.'));
      }
    });
  }

  private t(key: string, fallback: string): string {
    const value = this.translate?.instant(key);
    return value && value !== key ? value : fallback;
  }
}
