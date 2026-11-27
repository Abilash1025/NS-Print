import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, inject, signal, viewChild } from '@angular/core';
import { COMPANY } from '../../data/company';
import { FINISHES, FINISH_MARQUEE } from '../../data/finishes';
import { FinishOption } from '../../models';
import { RevealDirective } from '../../shared/reveal.directive';

const FINISH_IMG = 'assets/images/print';

/** Not in the shared FINISHES data; copy and photo come from the owner-approved finishes design. */
const SOFT_TOUCH: FinishOption = {
  id: 'soft',
  label: 'Soft-touch',
  description: 'Velvety laminate with a suede-like hand feel that invites a second touch.',
  image: `${FINISH_IMG}/print-paper-texture.webp`
};

/** Configurator order: matte, gloss, soft-touch, foil, emboss. */
function configuratorFinishes(): FinishOption[] {
  const list = [...FINISHES];
  const glossAt = list.findIndex((f) => f.id === 'gloss');
  list.splice(glossAt >= 0 ? glossAt + 1 : list.length, 0, SOFT_TOUCH);
  return list;
}

function sentenceCase(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

@Component({
  selector: 'app-finishes',
  standalone: true,
  imports: [RevealDirective],
  templateUrl: './finishes.component.html',
  styleUrl: './finishes.component.scss'
})
export class FinishesComponent implements AfterViewInit, OnDestroy {
  readonly finishes = FINISHES;
  readonly activeId = signal(FINISHES[0].id);
  readonly wipeKey = signal(0);

  readonly finishList = configuratorFinishes();
  readonly firstFinish = this.finishList[0];
  readonly finishTotal = String(this.finishList.length).padStart(2, '0');
  readonly marqueeWords = FINISH_MARQUEE.map(sentenceCase);

  private readonly fin = viewChild.required<ElementRef<HTMLElement>>('fxFin');
  private readonly zone = inject(NgZone);
  private disposeFin?: () => void;
  private destroyed = false;

  get active() {
    return this.finishes.find((f) => f.id === this.activeId()) ?? this.finishes[0];
  }

  select(id: string): void {
    if (this.activeId() === id) {
      return;
    }
    this.activeId.set(id);
    this.wipeKey.update((k) => k + 1);
  }

  ngAfterViewInit(): void {
    import('../../fx/fx-finishes.js')
      .then(({ initFinishes }) => {
        if (this.destroyed) {
          return;
        }
        // The WebGL frame loop and GSAP tweens run every frame; keep them out of change detection.
        this.disposeFin = this.zone.runOutsideAngular(() =>
          initFinishes(this.fin().nativeElement, {
            finishes: this.finishList,
            foilDetailImage: `${FINISH_IMG}/finish-foil-detail.webp`,
            brand: {
              name: COMPANY.name,
              subtitle: COMPANY.subtitle,
              tagline: COMPANY.tagline,
              phoneDisplay: COMPANY.phoneDisplay,
              email: COMPANY.email,
              addressLines: COMPANY.addressLines
            }
          })
        );
      })
      .catch((err: unknown) => console.error('[fx finishes]', err));
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    try {
      this.disposeFin?.();
    } catch (err) {
      console.error('[fx finishes]', err);
    }
    this.disposeFin = undefined;
  }
}
