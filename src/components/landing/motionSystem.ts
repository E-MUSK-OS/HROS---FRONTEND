import type { Transition, Variants } from 'framer-motion';

/**
 * Shared "Workday in Motion" animation system across all HROS public pages.
 * Animates only GPU-friendly transform & opacity properties.
 */
export const HROS_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const HROS_VIEWPORT = {
  once: true,
  amount: 0.18,
} as const;

export const HROS_SPRING: Transition = {
  type: 'spring',
  stiffness: 260,
  damping: 26,
};

export const fadeUpVariant: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: HROS_EASE },
  },
};

export const staggerContainerVariant: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.05,
    },
  },
};

export const cardAssembleVariant: Variants = {
  hidden: (custom: { x?: number; y?: number; scale?: number } = {}) => ({
    opacity: 0,
    x: custom.x ?? 0,
    y: custom.y ?? 24,
    scale: custom.scale ?? 0.96,
  }),
  visible: {
    opacity: 1,
    x: 0,
    y: 0,
    scale: 1,
    transition: { duration: 0.65, ease: HROS_EASE },
  },
};
