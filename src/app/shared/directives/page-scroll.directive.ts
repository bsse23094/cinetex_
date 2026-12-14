import { Directive, ElementRef, NgZone, afterNextRender, effect, inject, input, signal } from '@angular/core';
import { Router, Scroll } from '@angular/router';
import type { ScrollSmoother } from 'gsap/ScrollSmoother';

@Directive({ selector: '[appPageScroll]' })
export class PageScrollDirective {
  readonly appPageScroll = input(false);
  private readonly ready = signal(false);
  private readonly wrapper = inject(ElementRef<HTMLElement>).nativeElement;
  private readonly zone = inject(NgZone);
  private readonly router = inject(Router);

  constructor() {
    afterNextRender(() => this.ready.set(true));
    effect((onCleanup) => {
      if (!this.ready() || !this.appPageScroll()) return;
      const network = navigator as Navigator & { connection?: { saveData?: boolean } };
      if (network.connection?.saveData) return;

      this.zone.runOutsideAngular(() => {
        const preference = matchMedia('(prefers-reduced-motion: no-preference) and (pointer: fine)');
        let stopped = false;
        let smoother: ScrollSmoother | undefined;
        let cancelRestore: (() => void) | undefined;

        const restore = (top: number) => {
          if (!smoother) return;
          const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - innerHeight);
          smoother.scrollTop(Math.min(top, maxScroll()));
          if (top <= maxScroll()) return;

          // A route can initially display a short loading state. Restore once its content fits.
          const height = new ResizeObserver(() => {
            if (maxScroll() < top) return;
            cancelRestore?.();
            smoother?.scrollTop(top);
          });
          const events = ['wheel', 'pointerdown', 'keydown'] as const;
          const cancel = () => {
            clearTimeout(timeout);
            height.disconnect();
            for (const event of events) window.removeEventListener(event, cancel);
            cancelRestore = undefined;
          };
          const timeout = window.setTimeout(cancel, 2500);
          cancelRestore = cancel;
          for (const event of events) window.addEventListener(event, cancel, { passive: true });
          height.observe(document.body);
        };

        const sync = () => {
          if (!preference.matches) {
            cancelRestore?.();
            smoother?.kill();
            smoother = undefined;
            return;
          }
          if (smoother) return;

          void Promise.all([import('gsap'), import('gsap/ScrollTrigger'), import('gsap/ScrollSmoother')])
            .then(([{ gsap }, { ScrollTrigger }, { ScrollSmoother }]) => {
              if (stopped || smoother || !preference.matches) return;
              const content = this.wrapper.firstElementChild;
              if (!(content instanceof HTMLElement)) return;
              gsap.registerPlugin(ScrollTrigger, ScrollSmoother);
              if (ScrollTrigger.isTouch === 1) return;
              smoother = ScrollSmoother.create({
                wrapper: this.wrapper,
                content,
                smooth: 0.65,
                smoothTouch: 0,
                onFocusIn: (_, event) => event.target instanceof Node && this.wrapper.contains(event.target),
              });
            })
            .catch(() => {});
        };

        const navigation = this.router.events.subscribe((event) => {
          if (!(event instanceof Scroll)) return;
          // Angular applies its scroll position after the public router event is emitted.
          this.zone.runOutsideAngular(() => queueMicrotask(() => {
            if (stopped) return;
            cancelRestore?.();
            restore(event.position?.[1] ?? (event.anchor ? window.scrollY : 0));
          }));
        });
        preference.addEventListener('change', sync);
        sync();
        onCleanup(() => {
          stopped = true;
          navigation.unsubscribe();
          preference.removeEventListener('change', sync);
          cancelRestore?.();
          smoother?.kill();
        });
      });
    });
  }
}
