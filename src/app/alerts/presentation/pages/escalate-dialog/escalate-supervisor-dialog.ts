import { Component, Inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';

export interface EscalateDialogData {
  equipmentName: string;
  incidentDescription: string;
}

@Component({
  selector: 'app-escalate-supervisor-dialog',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatSelectModule,
    MatFormFieldModule,
    FormsModule,
    TranslatePipe
  ],
  templateUrl: './escalate-supervisor-dialog.html',
  styleUrls: ['./escalate-supervisor-dialog.css']
})
export class EscalateSupervisorDialog {
  readonly reasons = [
    'incident.escalate.reasons.temperature_exceeded',
    'incident.escalate.reasons.equipment_malfunction',
    'incident.escalate.reasons.contamination_risk',
    'incident.escalate.reasons.power_failure',
    'incident.escalate.reasons.sensor_error',
    'incident.escalate.reasons.other'
  ];

  readonly roles = [
    'SUPERVISOR',
    'SAFETY_MANAGER',
    'COORDINATOR',
    'DIRECTOR_OF_QUALITY'
  ];

  selectedReason = signal('');
  selectedRole = signal('SUPERVISOR');
  message = signal('');
  notifyEmail = signal(true);
  notifyInApp = signal(true);

  constructor(
    @Inject(MAT_DIALOG_DATA) readonly data: EscalateDialogData,
    private readonly dialogRef: MatDialogRef<EscalateSupervisorDialog>
  ) {}

  toggleEmail(): void {
    this.notifyEmail.set(!this.notifyEmail());
  }

  toggleInApp(): void {
    this.notifyInApp.set(!this.notifyInApp());
  }

  send(): void {
    this.dialogRef.close({
      reason: this.selectedReason(),
      nextRole: this.selectedRole(),
      message: this.message(),
      notifyEmail: this.notifyEmail(),
      notifyInApp: this.notifyInApp()
    });
  }

  cancel(): void {
    this.dialogRef.close(null);
  }
}
