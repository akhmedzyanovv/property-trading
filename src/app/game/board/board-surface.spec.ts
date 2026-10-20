import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BoardSurface } from './board-surface';

describe('BoardSurface', () => {
  function render(): ComponentFixture<BoardSurface> {
    const fixture = TestBed.createComponent(BoardSurface);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BoardSurface],
    }).compileComponents();
  });

  it('renders all 40 spaces as buttons in board order', () => {
    const el: HTMLElement = render().nativeElement;
    const spaces = el.querySelectorAll<HTMLButtonElement>(`.space[data-space-id]`);
    expect(spaces.length).toBe(40);
    for (let i = 0; i < 40; i++) {
      expect(Number(spaces[i].dataset['spaceId']), 'order').toBe(i);
    }
  });

  it('tints owned spaces with the owner colour and leaves others neutral', () => {
    const fixture = TestBed.createComponent(BoardSurface);
    fixture.componentRef.setInput('ownerColourBySpace', new Map([[1, 'red']]));
    fixture.detectChanges();
    const owned: HTMLButtonElement = fixture.nativeElement.querySelector('[data-space-id="1"]');
    expect(owned.style.getPropertyValue('--owner')).toBe('red');
    const neutral: HTMLButtonElement = fixture.nativeElement.querySelector('[data-space-id="2"]');
    expect(neutral.style.getPropertyValue('--owner')).toBe('');
  });

  it('emits the tapped SpaceId', async () => {
    const fixture = TestBed.createComponent(BoardSurface);
    const tapped: number[] = [];
    fixture.componentInstance.spaceTapped.subscribe((id) => tapped.push(id));
    fixture.detectChanges();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('[data-space-id="9"]');
    button.click();
    expect(tapped).toEqual([9]);
  });
});
