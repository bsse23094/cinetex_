import {
  Directive,
  ElementRef,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  AfterViewInit,
  inject,
} from '@angular/core';
import type { gsap } from 'gsap';

// A single timeline owns the active still, the lettering and the index shutters.
@Directive({ selector: '[appProjection]', standalone: true })
export class ProjectionDirective implements AfterViewInit, OnChanges, OnDestroy {
  @Input() appProjection: number | 'index' = 0;
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly zone = inject(NgZone);
  private engine?: typeof gsap;
  private animation?: gsap.core.Timeline;
  private frame = 0;
  private destroyed = false;
  private preference?: MediaQueryList;
  private stop = () => {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.animation?.revert();
    this.animation = undefined;
  };

  ngAfterViewInit() {
    if (typeof matchMedia === 'undefined') return;
    this.preference = matchMedia('(prefers-reduced-motion: reduce)');
    this.preference.addEventListener('change', this.stop);
    this.zone.runOutsideAngular(() => {
      if (
        !this.preference?.matches &&
        !(navigator as Navigator & { connection?: { saveData: boolean } }).connection?.saveData
      ) {
        import('gsap')
          .then(({ gsap }) => {
            if (!this.destroyed) this.engine = gsap;
          })
          .catch(() => {});
      }
    });
  }

  ngOnChanges() {
    this.stop();
    const engine = this.engine;
    if (!engine || this.preference?.matches) return;
    this.zone.runOutsideAngular(() => {
      this.frame = requestAnimationFrame(() => {
        const scene = this.host.nativeElement;
        const cue = engine.timeline({
          onComplete: () => {
            this.animation = undefined;
          },
          defaults: { ease: 'power3.out', duration: 0.55 },
        });
        this.animation = cue;
        if (this.appProjection === 'index') {
          cue
            .from(scene.querySelectorAll('.shutter'), {
              clipPath: 'inset(0 0 100% 0)',
              stagger: 0.045,
              clearProps: 'clipPath',
            })
            .from(
              scene.querySelectorAll('.shutter strong'),
              { opacity: 0, y: 12, stagger: 0.035, clearProps: 'opacity,transform' },
              0.12,
            );
        } else {
          const still = scene.querySelector('.selected');
          if (still)
            cue.from(still, {
              scale: 1.045,
              clipPath: 'inset(0 0 0 92%)',
              duration: 0.7,
              clearProps: 'clipPath,transform',
            });
          const copy = scene.querySelectorAll('.feature-text > *');
          if (copy.length)
            cue.from(
              copy,
              { y: 14, clipPath: 'inset(0 0 100% 0)', stagger: 0.05, clearProps: 'transform,clipPath' },
              0.04,
            );
        }
      });
    });
  }
  ngOnDestroy() {
    this.destroyed = true;
    this.stop();
    this.preference?.removeEventListener('change', this.stop);
  }
}
