import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import qrcode from 'qrcode-generator';
import { AuthStore } from '../../../../iam/application/auth.store';
import { SecurityStore } from '../../../application/security.store';
import { SecuritySessionDto } from '../../../infrastructure/security.service';

@Component({
  selector: 'app-security-access-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatTooltipModule,
    TranslatePipe,
  ],
  templateUrl: './security-access-page.component.html',
  styleUrls: ['./security-access-page.component.css']
})
export class SecurityAccessPageComponent implements OnInit {
  protected readonly authStore = inject(AuthStore);
  protected readonly securityStore = inject(SecurityStore);
  private readonly fb = inject(FormBuilder);
  private readonly snackBar = inject(MatSnackBar);
  private readonly translate = inject(TranslateService);

  passwordForm!: FormGroup;
  updatingPassword = false;
  totpVerifyCode = '';
  showDisablePanel = false;
  disablePassword = '';
  disableCode = '';

  readonly qrImageSrc = computed(() => {
    const uri = this.securityStore.setupData()?.otpauthUri;
    if (!uri) return null;
    try {
      const qr = qrcode(0, 'M');
      qr.addData(uri);
      qr.make();
      const svg = qr.createSvgTag(4, 2);
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    } catch {
      return null;
    }
  });

  ngOnInit(): void {
    this.initForm();
    this.securityStore.loadAll();
  }

  private initForm(): void {
    this.passwordForm = this.fb.group({
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]]
    }, {
      validators: this.passwordMatchValidator
    });
  }

  private passwordMatchValidator(g: FormGroup) {
    return g.get('newPassword')?.value === g.get('confirmPassword')?.value
      ? null : { mismatch: true };
  }

  onUpdatePassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      this.notify(this.translate.instant('settingsPage.securityAccess.passwordFormInvalid'));
      return;
    }

    const { currentPassword, newPassword } = this.passwordForm.value;
    this.updatingPassword = true;
    this.authStore.updatePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.updatingPassword = false;
        this.passwordForm.reset();
        this.authStore.updateSecurityFlags(false, false, 'OK');
        this.securityStore.loadStatus();
        this.securityStore.loadAuditTrails();
        this.notify(this.translate.instant('settingsPage.securityAccess.passwordUpdated'));
      },
      error: (err) => {
        this.updatingPassword = false;
        const msg = err.status === 400
          ? this.translate.instant('settingsPage.securityAccess.currentPasswordInvalid')
          : this.translate.instant('settingsPage.securityAccess.passwordUpdateFailed');
        this.notify(msg);
      }
    });
  }

  onStartSetup2FA(): void {
    this.totpVerifyCode = '';
    this.showDisablePanel = false;
    this.securityStore.startTwoFactorSetup();
  }

  onEnable2FA(): void {
    const code = this.totpVerifyCode.trim();
    if (code.length !== 6) return;
    this.securityStore.enableTwoFactor(code, () => {
      this.totpVerifyCode = '';
      this.notify(this.translate.instant('settingsPage.securityAccess.twoFactorEnabledMsg'));
    });
  }

  onOpenDisable2FA(): void {
    this.showDisablePanel = true;
    this.disablePassword = '';
    this.disableCode = '';
  }

  onCancelDisable2FA(): void {
    this.showDisablePanel = false;
    this.disablePassword = '';
    this.disableCode = '';
  }

  canDisable2FA(): boolean {
    if (this.securityStore.twoFactorLoading()) return false;
    const password = this.disablePassword.trim();
    const code = this.disableCode.trim();
    if (code.length > 0 && code.length !== 6 && code.length !== 8) return false;
    return password.length > 0 || code.length === 6 || code.length === 8;
  }

  onConfirmDisable2FA(): void {
    const password = this.disablePassword.trim();
    const code = this.disableCode.trim();
    if (code.length > 0 && code.length !== 6 && code.length !== 8) return;
    if (!password && !code) return;
    const payload: { password?: string; code?: string } = {};
    if (password) payload.password = password;
    if (code) payload.code = code;
    this.securityStore.disableTwoFactor(payload, () => {
      this.onCancelDisable2FA();
      this.notify(this.translate.instant('settingsPage.securityAccess.twoFactorDisabledMsg'));
    });
  }

  onRegenerateBackupCodes(): void {
    this.securityStore.regenerateBackupCodes(() => {
      this.notify(this.translate.instant('settingsPage.securityAccess.backupCodesRegenerated'));
    });
  }

  onRevokeSession(session: SecuritySessionDto): void {
    this.securityStore.revokeSession(session, () => {
      this.notify(this.translate.instant('settingsPage.securityAccess.sessionRevokedMsg'));
    });
  }

  copyText(value: string): void {
    if (!value || !navigator?.clipboard) return;
    navigator.clipboard.writeText(value).then(() => {
      this.notify(this.translate.instant('settingsPage.securityAccess.copied'));
    });
  }

  copyBackupCodes(codes: string[]): void {
    this.copyText(codes.join('\n'));
  }

  statusTone(status: string | undefined, atRisk: boolean | undefined, passwordExpired: boolean | undefined): 'ok' | 'warning' | 'error' {
    const normalized = (status || '').toUpperCase();
    if (normalized === 'LOCKED') return 'error';
    if (atRisk || passwordExpired || normalized === 'AT_RISK') return 'warning';
    return 'ok';
  }

  auditTone(action: string): 'ok' | 'warning' | 'error' | 'neutral' {
    const value = action.toLowerCase();
    if (value.includes('failed') || value.includes('locked')) return 'error';
    if (value.includes('revoked') || value.includes('disabled')) return 'warning';
    if (value.includes('succeeded') || value.includes('enabled')) return 'ok';
    return 'neutral';
  }

  private notify(message: string): void {
    this.snackBar.open(message, this.translate.instant('common.close'), {
      duration: 3000,
      horizontalPosition: 'end',
      verticalPosition: 'bottom'
    });
  }
}
