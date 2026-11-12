import { Injectable } from '@angular/core';
import { BaseApi } from '../../shared/infrastructure/base-api';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Alert } from '../domain/model/alert.entity';
import { AlertsApiEndpoint } from './alerts-api-endpoint';
import { AlertResource } from './alerts-response';
import { AlertAssembler } from './alert-assembler';
import { environment } from '../../../environments/environment';

@Injectable({providedIn: 'root'})
export class AlertsApi extends BaseApi {
  private readonly alertsEndpoint: AlertsApiEndpoint;
  private readonly assembler = new AlertAssembler();
  private readonly alertsUrl = `${environment.platformProviderApiBaseUrl}${environment.platformProviderAlertsEndpointPath}`;
  private readonly incidentsUrl = `${environment.platformProviderApiBaseUrl}${environment.platformProviderIncidentsEndpointPath}`;

  constructor(private readonly http: HttpClient) {
    super();
    this.alertsEndpoint = new AlertsApiEndpoint(http);
  }

  getAlerts(): Observable<Alert[]> {
    return this.alertsEndpoint.getAll();
  }

  getAlert(id: number): Observable<Alert> {
    return this.alertsEndpoint.getById(id);
  }

  createAlert(alert: Alert): Observable<Alert> {
    return this.alertsEndpoint.create(alert);
  }

  updateAlert(alert: Alert): Observable<Alert> {
    return this.alertsEndpoint.update(alert, alert.id);
  }

  deleteAlert(id: number): Observable<void> {
    return this.alertsEndpoint.delete(id);
  }

  acknowledgeAlert(id: number): Observable<Alert> {
    return this.http.post<AlertResource>(`${this.alertsUrl}/${id}/acknowledge`, {}).pipe(
      map(res => this.assembler.toEntityFromResource(res))
    );
  }

  attendAlert(id: number): Observable<Alert> {
    return this.http.post<AlertResource>(`${this.alertsUrl}/${id}/attend`, {}).pipe(
      map(res => this.assembler.toEntityFromResource(res))
    );
  }

  resolveAlert(id: number): Observable<Alert> {
    return this.http.post<AlertResource>(`${this.alertsUrl}/${id}/resolve`, {}).pipe(
      map(res => this.assembler.toEntityFromResource(res))
    );
  }

  closeAlert(id: number): Observable<Alert> {
    return this.http.post<AlertResource>(`${this.alertsUrl}/${id}/close`, {}).pipe(
      map(res => this.assembler.toEntityFromResource(res))
    );
  }

  acknowledgeIncident(id: number): Observable<any> {
    return this.http.post(`${this.incidentsUrl}/${id}/acknowledge`, {});
  }

  attendIncident(id: number): Observable<any> {
    return this.http.post(`${this.incidentsUrl}/${id}/attend`, {});
  }

  resolveIncident(id: number, actionTaken: string, technicianId: number = 1): Observable<any> {
    return this.http.post(`${this.incidentsUrl}/${id}/resolve`, {
      actionTaken,
      technicianId
    });
  }

  escalateIncident(id: number, escalationRole: string = 'SUPERVISOR'): Observable<any> {
    return this.http.post(`${this.incidentsUrl}/${id}/escalate`, {
      escalationRole
    });
  }

  closeIncident(id: number): Observable<any> {
    return this.http.post(`${this.incidentsUrl}/${id}/close`, {});
  }
}
