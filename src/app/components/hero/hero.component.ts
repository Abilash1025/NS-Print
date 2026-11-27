import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, inject, viewChild } from '@angular/core';
import { COMPANY } from '../../data/company';
import { RevealDirective } from '../../shared/reveal.directive';

@Component({
  selector: 'app-hero',
  standalone: true,
  imports: [RevealDirective],
  templateUrl: './hero.component.html',
  styleUrl: './hero.component.scss'
})
export class HeroComponent implements AfterViewInit, OnDestroy {
  readonly company = COMPANY;
  readonly slugName = COMPANY.name.toUpperCase();
  /** Staggered sheet delays for continuous feed loop */
  readonly sheets = [0, 1.6, 3.2, 4.8];

  private readonly line = viewChild.required<ElementRef<HTMLElement>>('fxLine');
  private readonly zone = inject(NgZone);
  private disposeLine?: () => void;
  private destroyed = false;

  ngAfterViewInit(): void {
    import('../../fx/fx-hero.js')
      .then(({ initHero }) => {
        if (this.destroyed) {
          return;
        }
        // The GSAP ticker runs every frame; keep it out of Angular change detection.
        this.disposeLine = this.zone.runOutsideAngular(() => initHero(this.line().nativeElement));
      })
      .catch((err: unknown) => console.error('[fx hero]', err));
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    try {
      this.disposeLine?.();
    } catch (err) {
      console.error('[fx hero]', err);
    }
    this.disposeLine = undefined;
  }
}
