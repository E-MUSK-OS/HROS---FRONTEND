'use client';

import React from 'react';
import { MotionConfig } from 'framer-motion';
import { LandingNavbar } from './LandingNavbar';
import { LandingFooter } from './LandingCtaAndFooter';
import styles from './landing.module.css';

export function LandingPageShell({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className={`${styles.landingRoot} flex flex-col`}>
        <div aria-hidden="true" className={`pointer-events-none fixed inset-0 z-0 ${styles.ambientHero}`} />
        <LandingNavbar />
        <main className="relative z-10 flex-1">{children}</main>
        <LandingFooter />
      </div>
    </MotionConfig>
  );
}
