import { TestBed, fakeAsync, tick, discardPeriodicTasks } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { SystemStatusService } from './system-status.service';
import { environment } from '../../../environments/environment';

describe('SystemStatusService', () => {
  let httpMock: HttpTestingController;
  const endpointUrl = `${environment.platformProviderApiBaseUrl}${environment.platformProviderSystemStatusEndpointPath}`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        SystemStatusService
      ]
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function pollAndRespond(respond: (req: TestRequest) => void): SystemStatusService {
    const service = TestBed.inject(SystemStatusService);
    tick(0);

    const req = httpMock.expectOne(endpointUrl);
    expect(req.request.method).toBe('GET');
    respond(req);

    TestBed.resetTestingModule();
    discardPeriodicTasks();
    return service;
  }

  it('maps HTTP_MODE status to CONNECTED', fakeAsync(() => {
    const service = pollAndRespond(req => req.flush({ status: 'HTTP_MODE' }));
    expect(service.systemStatus()).toBe('CONNECTED');
  }));

  it('maps DISCONNECTED status to DISCONNECTED', fakeAsync(() => {
    const service = pollAndRespond(req => req.flush({ status: 'DISCONNECTED' }));
    expect(service.systemStatus()).toBe('DISCONNECTED');
  }));

  it('maps CONNECTED status to CONNECTED', fakeAsync(() => {
    const service = pollAndRespond(req => req.flush({ status: 'CONNECTED' }));
    expect(service.systemStatus()).toBe('CONNECTED');
  }));

  it('maps HTTP 500 error to SERVER_ERROR', fakeAsync(() => {
    const service = pollAndRespond(req =>
      req.flush('Internal Server Error', { status: 500, statusText: 'Internal Server Error' })
    );
    expect(service.systemStatus()).toBe('SERVER_ERROR');
  }));
});
