import { Pipe, PipeTransform, inject } from '@angular/core';
import { TranslateService } from './translate.service';
import type { MessageId } from './messages.en';

@Pipe({
  name: 'translate',
  standalone: true,
  pure: false, // reactivity to signal changes if locale updates
})
export class TranslatePipe implements PipeTransform {
  private readonly translate = inject(TranslateService);

  transform(id: MessageId, params?: Record<string, string | number>): string {
    return this.translate.t(id, params);
  }
}
