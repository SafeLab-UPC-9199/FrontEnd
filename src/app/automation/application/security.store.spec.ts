import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthStore } from '../../iam/application/auth.store';
import { AuthenticatedUser } from '../../iam/domain/model/authenticated-user.entity';
import { AuthenticationPort } from '../../iam/domain/ports/authentication.port';
import { SecurityService } from '../infrastructure/security.service';
import { SecurityStore } from './security.store';

describe('SecurityStore', () => {
  let securitySpy: jasmine.SpyObj<SecurityService>;
  let authPortSpy: jasmine.SpyObj<AuthenticationPort>;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('token', 'jwt-token');
    localStorage.setItem('user', JSON.stringify(
      new AuthenticatedUser(1, 'user@lab.org', 'User', 'jwt-token', ['ROLE_ADMIN'], 1, false, false, 'OK')
    ));

    securitySpy = jasmine.createSpyObj<SecurityService>('SecurityService', [
      'getStatus',
      'setupTwoFactor',
      'enableTwoFactor',
      'disableTwoFactor',
      'regenerateBackupCodes',
      'getSessions',
      'revokeSession',
      'getAuditTrails'
    ]);
    authPortSpy = jasmine.createSpyObj<AuthenticationPort>('AuthenticationPort', [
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
        { provide: SecurityService, useValue: securitySpy },
        { provide: AuthenticationPort, useValue: authPortSpy },
        AuthStore,
        SecurityStore
      ]
    });
  });

  afterEach(() => localStorage.clear());

  it('loads security status and syncs atRisk flag to AuthStore', () => {
    const store = TestBed.inject(SecurityStore);
    const authStore = TestBed.inject(AuthStore);
    securitySpy.getStatus.and.returnValue(of({
      twoFactorEnabled: false,
      atRisk: true,
      passwordExpired: true,
      securityStatus: 'AT_RISK',
      failedAttempts: 2,
      activeSessionsCount: 1
    }));

    store.loadStatus();

    expect(store.status()?.atRisk).toBeTrue();
    expect(authStore.currentUser()?.atRisk).toBeTrue();
    expect(authStore.currentUser()?.passwordExpired).toBeTrue();
  });

  it('handles 2FA setup, enable with backup codes, and error states', () => {
    const store = TestBed.inject(SecurityStore);
    securitySpy.setupTwoFactor.and.returnValue(of({
      secret: 'JBSWY3DPEHPK3PXP',
      otpauthUri: 'otpauth://totp/SafeLab:user@lab.org?secret=JBSWY3DPEHPK3PXP'
    }));
    securitySpy.enableTwoFactor.and.returnValue(of({
      enabled: true,
      backupCodes: ['CODE-0001', 'CODE-0002']
    }));
    securitySpy.getStatus.and.returnValue(of({
      twoFactorEnabled: true,
      atRisk: false,
      passwordExpired: false,
      securityStatus: 'OK',
      failedAttempts: 0,
      activeSessionsCount: 1
    }));
    securitySpy.getAuditTrails.and.returnValue(of([]));

    store.startTwoFactorSetup();
    expect(store.setupData()?.secret).toBe('JBSWY3DPEHPK3PXP');

    store.enableTwoFactor('123456');
    expect(store.setupData()).toBeNull();
    expect(store.backupCodes()).toEqual(['CODE-0001', 'CODE-0002']);

    securitySpy.enableTwoFactor.and.returnValue(throwError(() => ({ error: { message: 'Invalid TOTP code' } })));
    store.enableTwoFactor('000000');
    expect(store.twoFactorError()).toBe('Invalid TOTP code');
  });

  it('revokes remote session from list and sorts audit trails newest-first', () => {
    const store = TestBed.inject(SecurityStore);
    securitySpy.getSessions.and.returnValue(of([
      { sessionId: 's1', ipAddress: '10.0.0.1', userAgent: 'Chrome', location: 'Local', createdAt: '2026-11-26T10:00:00Z', lastActivityAt: '2026-11-26T10:05:00Z', current: true },
      { sessionId: 's2', ipAddress: '10.0.0.2', userAgent: 'Firefox', location: 'Lima', createdAt: '2026-11-26T09:00:00Z', lastActivityAt: '2026-11-26T09:30:00Z', current: false }
    ]));
    securitySpy.revokeSession.and.returnValue(of(void 0));
    securitySpy.getStatus.and.returnValue(of({
      twoFactorEnabled: false,
      atRisk: false,
      passwordExpired: false,
      securityStatus: 'OK',
      failedAttempts: 0,
      activeSessionsCount: 1
    }));
    securitySpy.getAuditTrails.and.returnValue(of([
      { id: 1, action: 'security.login.succeeded', targetType: 'USER', targetId: '1', previousState: '', newState: 'OK', actor: 'user@lab.org', createdAt: '2026-11-26T09:00:00Z' },
      { id: 2, action: 'security.session.revoked', targetType: 'SESSION', targetId: 's2', previousState: 'ACTIVE', newState: 'REVOKED', actor: 'user@lab.org', createdAt: '2026-11-26T10:00:00Z' }
    ]));

    store.loadSessions();
    store.revokeSession(store.sessions()[1]);

    expect(store.sessions().map(s => s.sessionId)).toEqual(['s1']);
    expect(store.auditTrails()[0].id).toBe(2);
  });
});
