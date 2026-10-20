import { Component } from '@angular/core';

/**
 * Stub until US-F11 builds the real settlement overlay (UI-5). Replaced via
 * the SITUATION_OVERLAYS registry — this file then disappears.
 */
@Component({
  selector: 'app-settlement-stub',
  template: `
    <p class="stub__headline">Settlement</p>
    <p class="stub__note">Overlay placeholder — built in F11.</p>
  `,
})
export class SettlementStub {}
