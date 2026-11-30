import { ApplicationConfig, Injectable, inject, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import { Subscription } from 'rxjs';
import { authInterceptor } from './iam/infrastructure/authentication.interceptor';
import { AuthenticationPort } from './iam/domain/ports/authentication.port';
import { AuthenticationApiService } from './iam/infrastructure/authentication-api.service';

@Injectable()
export class SafeLabTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly translate = inject(TranslateService);
  private sub?: Subscription;

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const key = this.buildTitle(snapshot) || this.extractRouteTitle(snapshot.root);
    this.sub?.unsubscribe();
    if (!key) {
      this.title.setTitle('SafeLab');
      return;
    }
    this.sub = this.translate.stream(key).subscribe(translated => {
      const resolved = translated && translated !== key ? translated : 'SafeLab';
      this.title.setTitle(resolved === 'SafeLab' ? 'SafeLab' : `${resolved} | SafeLab`);
    });
  }

  private extractRouteTitle(route: ActivatedRouteSnapshot): string | undefined {
    let current: ActivatedRouteSnapshot | null = route;
    let found: string | undefined;
    while (current) {
      if (typeof current.data?.['title'] === 'string') {
        found = current.data['title'];
      }
      current = current.firstChild;
    }
    return found;
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideTranslateService({
      loader: provideTranslateHttpLoader({ prefix: '/i18n/', suffix: '.json', useHttpBackend: true }),
      lang: 'en',
      fallbackLang: 'en'
    }),
    { provide: AuthenticationPort, useClass: AuthenticationApiService },
    { provide: TitleStrategy, useClass: SafeLabTitleStrategy }
  ]
};
