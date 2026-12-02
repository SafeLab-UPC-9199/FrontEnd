import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatSelect, MatOption, MatSelectTrigger } from '@angular/material/select';
import { MatFormField, MatLabel, MatPrefix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import {TranslatePipe} from '@ngx-translate/core';

@Component({
  selector: 'app-laboratories-toolbar',
  imports: [
    RouterLink,
    MatSelect,
    MatOption,
    MatSelectTrigger,
    MatFormField,
    MatLabel,
    MatPrefix,
    MatInput,
    MatButtonToggleGroup,
    MatButtonToggle,
    MatButton,
    MatIcon,
    TranslatePipe
  ],
  templateUrl: './laboratories-toolbar.component.html',
  styleUrls: ['./laboratories-toolbar.component.css']
})
export class LaboratoriesToolbarComponent {
  totalCount = input.required<number>();
  locations = input.required<string[]>();
  viewMode = input.required<'grid' | 'list'>();

  searchChange = output<string>();
  statusChange = output<string>();
  locationChange = output<string>();
  viewModeChange = output<'grid' | 'list'>();
}
