import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { AuthStore } from '../../../application/auth.store';

@Component({
  selector: 'app-login-page',
  imports: [
    FormsModule,
    MatIconModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    TranslatePipe,
  ],
  templateUrl: './login-page.component.html',
  styleUrl: './login-page.component.css',
})
export class LoginPageComponent implements OnInit {
  readonly authStore = inject(AuthStore);
  private readonly route = inject(ActivatedRoute);
  private readonly translate = inject(TranslateService);

  email = '';
  password = '';
  totpCode = '';
  backupCode = '';
  useBackupCode = false;
  rememberMe = false;
  showPassword = false;
  successMessage: string | null = null;
  sessionNotice: string | null = null;

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      if (params['confirmed'] === 'true') {
        this.successMessage = this.translate.instant('iam.login.accountConfirmed');
      }
      if (params['sessionExpired'] === 'true') {
        this.sessionNotice = this.translate.instant('iam.login.sessionExpiredNotice');
      }
      if (params['email']) {
        this.email = params['email'];
      }
    });
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  toggleBackupCode(): void {
    this.useBackupCode = !this.useBackupCode;
    this.totpCode = '';
    this.backupCode = '';
  }

  onCancelTwoFactor(): void {
    this.totpCode = '';
    this.backupCode = '';
    this.useBackupCode = false;
    this.authStore.resetTwoFactor();
  }

  onSignIn(): void {
    if (!this.email || !this.password) return;
    if (this.authStore.twoFactorRequired()) {
      const totp = this.useBackupCode ? undefined : this.totpCode.trim();
      const backup = this.useBackupCode ? this.backupCode.trim() : undefined;
      if (!totp && !backup) return;
      this.authStore.signIn(this.email, this.password, totp, backup);
      return;
    }
    this.sessionNotice = null;
    this.authStore.signIn(this.email, this.password);
  }

  canSubmit(): boolean {
    if (this.authStore.loading()) return false;
    if (!this.email || !this.password) return false;
    if (!this.authStore.twoFactorRequired()) return true;
    return this.useBackupCode ? this.backupCode.trim().length >= 6 : this.totpCode.trim().length === 6;
  }

  onClearTestUsers(): void {
    this.authStore.cleanTestUsers(() => {
      this.successMessage = 'All test users cleared successfully! Admin was preserved.';
      setTimeout(() => {
        this.successMessage = null;
      }, 5000);
    });
  }
}
