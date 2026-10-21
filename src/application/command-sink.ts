import type { ControlId } from '../domain/game/view/controls-mapping';

/**
 * Port for submitting a game command chosen by the US-F13.3 controls mapping
 * (UI-14, NFR-5). The engine sequencer validates command ownership; the UI
 * submits only controls the mapping presented as active. A real transport
 * (WebRTC mesh, F1+) implements this; the fixture adapter stands in until F2/F3.
 */
export interface CommandSink {
  submit(controlId: ControlId): void;
}
