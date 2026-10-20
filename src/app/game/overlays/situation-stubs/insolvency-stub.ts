import { Component } from '@angular/core';

/**
 * Stub until US-F11 builds the real insolvency wizard overlay (UI-8).
 * Replaced via the SITUATION_OVERLAYS registry — this file then disappears.
 */
@Component({
  selector: 'app-insolvency-stub',
  template: `
    <p class="stub__headline">Insolvency</p>
    <p class="stub__note">Overlay placeholder — built in F11.</p>
  `,
})
export class InsolvencyStub {}
