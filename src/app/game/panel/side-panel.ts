import { Component } from '@angular/core';
import { PlayerRoster } from './player-roster';
import { DeedList } from './deed-list';
import { MessageLog } from './message-log';

/**
 * Side panel (UI-9): player roster above the deed list, above the persistent
 * message log. On ≤767 px the roster collapses to a fixed summary bar with
 * an expand toggle (NFR-6).
 */
@Component({
  selector: 'app-side-panel',
  imports: [PlayerRoster, DeedList, MessageLog],
  templateUrl: './side-panel.html',
  styleUrl: './side-panel.css',
})
export class SidePanel {}
