import { Component } from '@angular/core';

/**
 * Stub until US-F4 builds the real auction overlay (UI-1). Replaced via
 * the SITUATION_OVERLAYS registry — this file then disappears.
 */
@Component({
  selector: 'app-auction-stub',
  template: `
    <p class="stub__headline">Auction</p>
    <p class="stub__note">Overlay placeholder — built in F4.</p>
  `,
})
export class AuctionStub {}
