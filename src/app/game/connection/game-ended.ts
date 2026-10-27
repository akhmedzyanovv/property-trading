import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateService } from '../../i18n/translate.service';

@Component({
  selector: 'app-game-ended',
  templateUrl: './game-ended.html',
  styleUrl: './game-ended.css',
})
export class GameEnded {
  private readonly router = inject(Router);
  protected readonly translate = inject(TranslateService);

  protected returnHome(): void {
    void this.router.navigate(['/']);
  }
}
