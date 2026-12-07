"use client";

import { useEffect } from "react";

let activeLocks = 0;
let savedStyles: {
  htmlOverflow: string;
  bodyOverflow: string;
  htmlOverscroll: string;
  bodyOverscroll: string;
  bodyPaddingRight: string;
} | null = null;

export function acquireBodyScrollLock(): void {
  if (typeof document === "undefined") return;
  if (activeLocks === 0) {
    const html = document.documentElement;
    const body = document.body;
    const scrollbarW = Math.max(
      0,
      window.innerWidth - html.clientWidth
    );
    savedStyles = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      htmlOverscroll: html.style.overscrollBehavior,
      bodyOverscroll: body.style.overscrollBehavior,
      bodyPaddingRight: body.style.paddingRight,
    };
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overscrollBehavior = "none";
    if (scrollbarW > 0 && !body.style.paddingRight) {
      body.style.paddingRight = `${scrollbarW}px`;
    }
  }
  activeLocks += 1;
}

export function releaseBodyScrollLock(): void {
  if (typeof document === "undefined" || activeLocks <= 0) return;
  activeLocks -= 1;
  if (activeLocks === 0 && savedStyles) {
    const html = document.documentElement;
    const body = document.body;
    html.style.overflow = savedStyles.htmlOverflow;
    body.style.overflow = savedStyles.bodyOverflow;
    html.style.overscrollBehavior = savedStyles.htmlOverscroll;
    body.style.overscrollBehavior = savedStyles.bodyOverscroll;
    body.style.paddingRight = savedStyles.bodyPaddingRight;
    savedStyles = null;
  }
}

export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) return;
    acquireBodyScrollLock();
    return () => {
      releaseBodyScrollLock();
    };
  }, [locked]);
}
