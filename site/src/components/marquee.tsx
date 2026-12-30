"use client";

import { type ComponentPropsWithoutRef, useLayoutEffect, useRef } from "react";

export function Marquee(props: ComponentPropsWithoutRef<"div">) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const marquee = ref.current!;
    const scroller = marquee.closest<HTMLElement>(".ll-scroller");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    type MarqueeMotion = {
      frame: number;
      scrollFrame: number;
      lastScrollProgress: number;
      pointerId: number | null;
      previousClientX: number;
      rectWidth: number;
      startedAt: number;
      startPercent: number;
      targetPercent: number;
      xPercent: number;
    };
    const originalTransform = marquee.style.transform;
    const section = marquee.closest<HTMLElement>(".ll-section--logos");
    const motion: MarqueeMotion = {
      frame: 0,
      scrollFrame: 0,
      lastScrollProgress: -1,
      pointerId: null,
      previousClientX: 0,
      rectWidth: marquee.getBoundingClientRect().width,
      startedAt: 0,
      startPercent: 0,
      targetPercent: 0,
      xPercent: 0,
    };

    const render = () => {
      // The source ships four identical logo groups. Its modulo calculation
      // can therefore jump by 25/50% without a visible seam while preserving
      // drag direction across either edge of the repeated strip.
      const wrappedPercent =
        (motion.xPercent + 50 * Math.ceil(Math.abs(motion.xPercent) / 50)) % 75;
      marquee.style.transform = `translateX(${-wrappedPercent}%)`;
    };
    const animateToTarget = (now: number) => {
      const progress = Math.max(0, Math.min(1, (now - motion.startedAt) / 750));
      const eased = 1 - (1 - progress) ** 5;
      motion.xPercent =
        motion.startPercent + (motion.targetPercent - motion.startPercent) * eased;
      render();
      if (progress < 1) {
        motion.frame = requestAnimationFrame(animateToTarget);
      } else {
        motion.frame = 0;
      }
    };
    const moveBy = (deltaX: number) => {
      if (!Number.isFinite(deltaX) || motion.rectWidth <= 0) return;
      motion.targetPercent -= (80 * deltaX) / motion.rectWidth;
      if (motion.frame) cancelAnimationFrame(motion.frame);
      motion.startPercent = motion.xPercent;
      motion.startedAt = performance.now();
      if (reducedMotion) {
        motion.xPercent = motion.targetPercent;
        render();
        motion.frame = 0;
        return;
      }
      motion.frame = requestAnimationFrame(animateToTarget);
    };
    const measure = () => {
      motion.rectWidth = marquee.getBoundingClientRect().width;
    };
    const updateScrollProgress = () => {
      motion.scrollFrame = 0;
      if (!section || !scroller) return;

      const viewportRect = scroller.getBoundingClientRect();
      const viewportHeight = scroller.clientHeight || window.innerHeight;
      const sectionRect = section.getBoundingClientRect();
      const sectionTop = sectionRect.top - viewportRect.top;
      const travel = viewportHeight + sectionRect.height;
      if (travel <= 0) return;

      const normalized = Math.max(
        0,
        Math.min(1, (viewportHeight - sectionTop) / travel),
      );
      const progress = -1 + normalized * 2;
      const delta = motion.lastScrollProgress - progress;
      motion.lastScrollProgress = progress;

      // The source's sections/logos module converts ScrollTrigger progress
      // into the same drag input used by pointer gestures. Its trigger runs
      // from `top bottom` to `bottom top` and feeds each progress delta at a
      // 300px scale into the base marquee's eased, wrapped motion.
      if (Math.abs(delta) > 0.000001) moveBy(delta * 300);
    };
    const scheduleScrollProgress = () => {
      if (motion.scrollFrame) return;
      motion.scrollFrame = requestAnimationFrame(updateScrollProgress);
    };
    const handleResize = () => {
      measure();
      scheduleScrollProgress();
    };
    const endDrag = (event: PointerEvent) => {
      if (motion.pointerId !== event.pointerId) return;
      if (marquee.hasPointerCapture(event.pointerId)) {
        marquee.releasePointerCapture(event.pointerId);
      }
      motion.pointerId = null;
      delete marquee.dataset.replicaMarqueeDragging;
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      motion.pointerId = event.pointerId;
      motion.previousClientX = event.clientX;
      marquee.dataset.replicaMarqueeDragging = "true";
      marquee.setPointerCapture(event.pointerId);
    };
    const handlePointerMove = (event: PointerEvent) => {
      if (motion.pointerId !== event.pointerId) return;
      const deltaX = event.clientX - motion.previousClientX;
      motion.previousClientX = event.clientX;
      moveBy(deltaX);
    };

    marquee.dataset.replicaMarqueeEnhanced = "true";
    marquee.addEventListener("pointerdown", handlePointerDown);
    marquee.addEventListener("pointermove", handlePointerMove);
    marquee.addEventListener("pointerup", endDrag);
    marquee.addEventListener("pointercancel", endDrag);
    scroller?.addEventListener("scroll", scheduleScrollProgress, { passive: true });
    window.addEventListener("resize", handleResize);
    scheduleScrollProgress();
    return () => {
      if (motion.frame) cancelAnimationFrame(motion.frame);
      if (motion.scrollFrame) cancelAnimationFrame(motion.scrollFrame);
      marquee.removeEventListener("pointerdown", handlePointerDown);
      marquee.removeEventListener("pointermove", handlePointerMove);
      marquee.removeEventListener("pointerup", endDrag);
      marquee.removeEventListener("pointercancel", endDrag);
      scroller?.removeEventListener("scroll", scheduleScrollProgress);
      window.removeEventListener("resize", handleResize);
      marquee.style.transform = originalTransform;
      delete marquee.dataset.replicaMarqueeDragging;
      delete marquee.dataset.replicaMarqueeEnhanced;
    };
  }, [props.children]);
  return <div className="ll-block--logo-marquee js-marquee-container" {...props} ref={ref} data-ui="Marquee" />;
}
