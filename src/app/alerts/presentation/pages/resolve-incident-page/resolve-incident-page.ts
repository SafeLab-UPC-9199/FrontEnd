import { Component, inject, signal, computed } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink, Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AlertsStore } from '../../../application/alerts.store';
import { AlertsApi } from '../../../infrastructure/alerts-api';
import { Alert } from '../../../domain/model/alert.entity';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

type ResolutionType = 'manual' | 'automated' | 'escalated';

@Component({
  selector: 'app-resolve-incident-page',
  standalone: true,
  imports: [MatIconModule, RouterLink, FormsModule, CommonModule, TranslatePipe, MatProgressSpinner, MatSnackBarModule],
  templateUrl: './resolve-incident-page.html',
  styleUrls: ['./resolve-incident-page.css'],
})
export class ResolveIncidentPage {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly alertsStore = inject(AlertsStore);
  private readonly alertsApi = inject(AlertsApi);
  private readonly snackBar = inject(MatSnackBar);
  private readonly translate = inject(TranslateService);

  resolutionNote = signal<string>('');
  resolutionType = signal<ResolutionType>('manual');
  scheduleFollowUp = signal<boolean>(false);
  uploadedFileName = signal<string | null>(null);
  uploadedFilePreview = signal<string | null>(null);
  isDraggingOver = signal<boolean>(false);

  readonly MAX_CHARS = 500;
  readonly alertId = signal<number | null>(null);
  readonly incidentId = signal<number | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly isLoading = computed(() => {
    return this.alertsStore.loading() || !this.alert();
  });

  readonly alert = computed(() => {
    const id = this.alertId();
    return id ? this.alertsStore.getAlertById(id)() : undefined;
  });

  readonly location = computed(() => {
    const currentAlert = this.alert();
    return currentAlert?.labLocation || 'Building C - Level 1';
  });

  readonly currentValue = computed(() => {
    const currentAlert = this.alert();
    return currentAlert?.metrics?.find(m => m.label === 'currentValue')?.value || 'N/A';
  });

  readonly thresholdValue = computed(() => {
    const currentAlert = this.alert();
    return currentAlert?.metrics?.find(m => m.label === 'threshold')?.value || '8.0°C';
  });

  readonly exceededByValue = computed(() => {
    const currentAlert = this.alert();
    return currentAlert?.metrics?.find(m => m.label === 'exceededBy')?.value || 'N/A';
  });

  readonly affectedEquipment = computed(() => {
    const currentAlert = this.alert();
    return currentAlert?.equipmentName || 'Room Ambient';
  });

  readonly sensorId = computed(() => {
    const currentAlert = this.alert();
    return currentAlert?.sensorName || 'N/A';
  });

  readonly startedTimeAbsolute = computed(() => {
    const currentAlert = this.alert();
    if (!currentAlert || !currentAlert.createdAt) return '08:21 AM';
    return currentAlert.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  });

  readonly startedTimeAgo = computed(() => {
    const currentAlert = this.alert();
    if (!currentAlert || !currentAlert.createdAt) return '38 minutes ago';
    const diffMs = new Date().getTime() - currentAlert.createdAt.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins === 1) return '1 minute ago';
    return `${diffMins} minutes ago`;
  });

  constructor() {
    this.alertsStore.loadAlerts();

    this.route.queryParams.subscribe(params => {
      const id = params['id'];
      if (id) {
        this.alertId.set(Number(id));
      }
      const incId = Number(params['incidentId']);
      this.incidentId.set(Number.isFinite(incId) && incId > 0 ? incId : null);
    });
  }

  get noteLength(): number {
    return this.resolutionNote().length;
  }

  get canConfirm(): boolean {
    return this.resolutionNote().trim().length >= 10;
  }

  setResolutionType(type: ResolutionType): void {
    this.resolutionType.set(type);
  }

  onNoteChange(value: string): void {
    if (value.length <= this.MAX_CHARS) {
      this.resolutionNote.set(value);
    }
  }

  toggleFollowUp(): void {
    this.scheduleFollowUp.set(!this.scheduleFollowUp());
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.processFile(input.files[0]);
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDraggingOver.set(true);
  }

  onDragLeave(): void {
    this.isDraggingOver.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDraggingOver.set(false);
    const file = event.dataTransfer?.files[0];
    if (file) {
      this.processFile(file);
    }
  }

  private processFile(file: File): void {
    const allowed = ['image/jpeg', 'image/png'];
    const maxSize = 5 * 1024 * 1024;
    if (!allowed.includes(file.type) || file.size > maxSize) return;

    this.uploadedFileName.set(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      this.uploadedFilePreview.set(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  }

  removePhoto(): void {
    this.uploadedFileName.set(null);
    this.uploadedFilePreview.set(null);
  }

  onConfirm(): void {
    if (!this.canConfirm) return;

    const id = this.alertId();
    if (id) {
      const currentAlert = this.alertsStore.getAlertById(id)();
      if (currentAlert) {
        const note = this.resolutionNote().trim();
        this.actionError.set(null);
        this.alertsApi.resolveAlert(id).subscribe({
          next: () => {
            const incId = this.incidentId();
            if (!incId) {
              this.alertsStore.loadAlerts();
              this.router.navigate(['/alerts']);
              return;
            }
            this.alertsApi.resolveIncident(incId, note).subscribe({
              next: () => {
                this.alertsStore.loadAlerts();
                this.router.navigate(['/alerts']);
              },
              error: (err) => this.showError(err)
            });
          },
          error: (err) => this.showError(err)
        });
        return;
      }
    }
    this.router.navigate(['/alerts']);
  }

  private showError(err: any): void {
    const msg = err?.error?.message || (typeof err?.error === 'string' ? err.error : null) || this.translate.instant('incident.details.actionFailed');
    this.actionError.set(msg);
    this.snackBar.open(msg, this.translate.instant('common.close'), { duration: 4000 });
  }
}
