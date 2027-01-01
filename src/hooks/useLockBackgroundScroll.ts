import { useEffect, RefObject } from 'react';

const activeLocks = new WeakMap<
  HTMLElement,
  { count: number; originalOverflowY: string }
>();

function acquireOverflowLock(el: HTMLElement | null): (() => void) | null {
  if (!el) return null;
  const entry = activeLocks.get(el);
  if (entry) {
    entry.count += 1;
  } else {
    activeLocks.set(el, {
      count: 1,
      originalOverflowY: el.style.overflowY,
    });
    el.style.overflowY = 'hidden';
  }
  return () => {
    const current = activeLocks.get(el);
    if (!current) return;
    current.count -= 1;
    if (current.count <= 0) {
      el.style.overflowY = current.originalOverflowY;
      activeLocks.delete(el);
    }
  };
}

/**
 * Prevents background page, modal, or container scrolling while a portaled
 * dropdown/popover is open, while still allowing scrolling inside any
 * scrollable list within `menuRef`.
 * Uses reference counting so overlapping dropdown transitions never leave
 * `overflowY: hidden` stuck on `body` or `main`.
 */
export function useLockBackgroundScroll(
  isOpen: boolean,
  triggerRef: RefObject<HTMLElement | null>,
  menuRef: RefObject<HTMLElement | null>
) {
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    const seen = new Set<HTMLElement>();
    const releases: Array<() => void> = [];

    const lockEl = (el: HTMLElement | null) => {
      if (!el || seen.has(el)) return;
      seen.add(el);
      const release = acquireOverflowLock(el);
      if (release) releases.push(release);
    };

    lockEl(document.body);
    lockEl(document.querySelector('main') as HTMLElement | null);

    let parent = triggerRef.current?.parentElement || null;
    while (parent && parent !== document.body) {
      const style = window.getComputedStyle(parent);
      if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
        lockEl(parent);
      }
      parent = parent.parentElement;
    }

    const onWheelOrTouchMove = (e: WheelEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (menuRef.current && target && menuRef.current.contains(target)) {
        let el: HTMLElement | null =
          target instanceof HTMLElement ? target : target.parentElement;
        while (el && el !== menuRef.current.parentElement) {
          const style = window.getComputedStyle(el);
          const canScrollY =
            (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
            el.scrollHeight > el.clientHeight;
          if (canScrollY) {
            if (e instanceof WheelEvent) {
              const atTop = el.scrollTop <= 0;
              const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
              if ((atTop && e.deltaY < 0) || (atBottom && e.deltaY > 0)) {
                e.preventDefault();
              }
            }
            return;
          }
          if (el === menuRef.current) break;
          el = el.parentElement;
        }
        e.preventDefault();
        return;
      }

      e.preventDefault();
    };

    window.addEventListener('wheel', onWheelOrTouchMove, { passive: false, capture: true });
    window.addEventListener('touchmove', onWheelOrTouchMove, { passive: false, capture: true });

    return () => {
      window.removeEventListener('wheel', onWheelOrTouchMove, { capture: true });
      window.removeEventListener('touchmove', onWheelOrTouchMove, { capture: true });
      for (const release of releases) {
        release();
      }
    };
  }, [isOpen, triggerRef, menuRef]);
}
