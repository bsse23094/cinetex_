import { Directive, ElementRef, NgZone, OnDestroy, afterNextRender, inject } from '@angular/core';

@Directive({ selector: '[appScrollCue]' })
export class ScrollCueDirective implements OnDestroy {
  private readonly element = inject(ElementRef<HTMLElement>).nativeElement;
  private readonly zone = inject(NgZone);
  private cleanup?: () => void;
  private destroyed = false;

  constructor() {
    afterNextRender(() => {
      const preference = '(prefers-reduced-motion: no-preference)';
      if (!matchMedia(preference).matches) return;
      this.zone.runOutsideAngular(() => {
        void Promise.all([import('gsap'), import('gsap/ScrollTrigger')])
          .then(([{ gsap }, { ScrollTrigger }]) => {
            if (this.destroyed || this.element.getBoundingClientRect().top < innerHeight) return;
            gsap.registerPlugin(ScrollTrigger);
            const motion = gsap.matchMedia();
            this.cleanup = () => motion.revert();
            motion.add(preference, () => {
              ScrollTrigger.create({
                trigger: this.element,
                start: 'top 94%',
                once: true,
                onEnter: () => {
                  if (this.element.contains(document.activeElement)) return;
                  gsap.from(this.element, {
                    y: 22,
                    opacity: 0.72,
                    duration: 0.65,
                    ease: 'power2.out',
                    clearProps: 'opacity,transform',
                  });
                },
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
