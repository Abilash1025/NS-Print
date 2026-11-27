import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, inject, viewChild } from '@angular/core';
import { PROCESS_STEPS } from '../../data/navigation';
import { RevealDirective } from '../../shared/reveal.directive';

@Component({
  selector: 'app-process',
  standalone: true,
  imports: [RevealDirective],
  templateUrl: './process.component.html',
  styleUrl: './process.component.scss'
})
export class ProcessComponent implements AfterViewInit, OnDestroy {
  readonly steps = PROCESS_STEPS;
  /** CMYK marker per step, in order. */
  readonly inks = ['c', 'm', 'y', 'k'];
  /** Docket sign-off line per step, matched to PROCESS_STEPS by position. */
  readonly signOffs = ['Brief received', 'Proof approved', 'Press checked', 'Dispatched'];

  private readonly docket = viewChild.required<ElementRef<HTMLElement>>('docket');
  private readonly zone = inject(NgZone);
  private disposeDocket?: () => void;
  private destroyed = false;

  ngAfterViewInit(): void {
    import('../../fx/fx-process.js')
      .then(({ initProcess }) => {
        if (this.destroyed) {
          return;
        }
        // Scroll handler fires continuously; keep it out of change detection.
        this.disposeDocket = this.zone.runOutsideAngular(() => initProcess(this.docket().nativeElement));
      })
      .catch((err: unknown) => console.error('[fx process]', err));
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    try {
      this.disposeDocket?.();
    } catch (err) {
      console.error('[fx process]', err);
    }
    this.disposeDocket = undefined;
  }
}
