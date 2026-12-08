'use client';

import React from 'react';
import { MotionConfig } from 'framer-motion';
import { LandingNavbar } from '@/components/landing/LandingNavbar';
import { LandingHero } from '@/components/landing/LandingHero';
import { LandingFeatures } from '@/components/landing/LandingFeatures';
import { LandingWorkspace } from '@/components/landing/LandingWorkspace';
import { LandingWhyHros } from '@/components/landing/LandingWhyHros';
import { LandingSecurity } from '@/components/landing/LandingSecurity';
import { LandingFaq } from '@/components/landing/LandingFaq';
import { LandingFinalCta, LandingFooter } from '@/components/landing/LandingCtaAndFooter';
import styles from '@/components/landing/landing.module.css';

export default function HomePage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className={`${styles.landingRoot} flex flex-col`}>
        <LandingNavbar />

        <main className="flex-1">
          <LandingHero />
          <LandingFeatures />
          <LandingWorkspace />
          <LandingWhyHros />
          <LandingSecurity />
          <LandingFaq />
          <LandingFinalCta />
        </main>

        <LandingFooter />
      </div>
    </MotionConfig>
  );
}
