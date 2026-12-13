import { Directive, ElementRef, NgZone, OnDestroy, afterNextRender, inject, input } from '@angular/core';

@Directive({ selector: '[appScrollCue]' })
export class ScrollCueDirective implements OnDestroy {
  readonly appScrollCue = input<'' | 'art'>('');
  private readonly element = inject(ElementRef<HTMLElement>).nativeElement;
  private readonly zone = inject(NgZone);
  private cleanup?: () => void;
  private destroyed = false;

  constructor() {
    afterNextRender(() => {
      const preference = '(prefers-reduced-motion: no-preference)';
      const network = navigator as Navigator & { connection?: { saveData?: boolean } };
      if (!matchMedia(preference).matches || network.connection?.saveData) return;
      this.zone.runOutsideAngular(() => {
        void Promise.all([import('gsap'), import('gsap/ScrollTrigger')])
          .then(([{ gsap }, { ScrollTrigger }]) => {
            if (this.destroyed) return;
            const art = this.appScrollCue() === 'art';
            if (!art && this.element.getBoundingClientRect().top < innerHeight) return;
            gsap.registerPlugin(ScrollTrigger);
            const motion = gsap.matchMedia();
            this.cleanup = () => motion.revert();
            motion.add(preference, (context) => {
              if (art) {
                gsap.fromTo(
                  this.element,
                  { '--film-scroll-y': '0px', '--film-scroll-scale': 1 },
                  {
                    '--film-scroll-y': '16px',
                    '--film-scroll-scale': 1.12,
                    ease: 'none',
                    scrollTrigger: {
                      trigger: this.element,
                      start: 'top 75%',
                      end: 'bottom top',
                      scrub: 0.45,
                    },
                  },
                );
                return;
              }

              const reveal = context.add('reveal', () => {
                if (this.element.contains(document.activeElement)) return;
                gsap.from(this.element, {
                  y: 22,
                  opacity: 0.72,
                  duration: 0.65,
                  ease: 'power2.out',
                  clearProps: 'opacity,transform',
                });
              });
              ScrollTrigger.create({
                trigger: this.element,
                start: 'top 94%',
                once: true,
                onEnter: () => reveal(),
              });
            });
          })
          .catch(() => {});
      });
    });
  }

  ngOnDestroy() {
    this.destroyed = true;
    this.cleanup?.();
  }
}
