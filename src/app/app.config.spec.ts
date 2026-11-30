import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TranslateLoader, TranslateService } from '@ngx-translate/core';
import { appConfig } from './app.config';
import { routes } from './app.routes';

describe('AppConfig i18n & TitleStrategy', () => {
  it('loads ./i18n/en.json via TranslateHttpLoader and updates title', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        ...appConfig.providers,
        provideHttpClientTesting()
      ]
    });

    const loader = TestBed.inject(TranslateLoader);
    const translate = TestBed.inject(TranslateService);
    const httpMock = TestBed.inject(HttpTestingController);
    const router = TestBed.inject(Router);

    expect(loader.constructor.name).toBe('TranslateHttpLoader');
    const reqs = httpMock.match('/i18n/en.json');
    expect(reqs.length).toBeGreaterThan(0);
    reqs.forEach(r => r.flush({ iam: { login: { signIn: 'Sign in' } } }));

    await router.navigateByUrl('/login');
    expect(document.title).toBe('Sign in | SafeLab');
    expect(translate.instant('iam.login.signIn')).toBe('Sign in');
  });
});
