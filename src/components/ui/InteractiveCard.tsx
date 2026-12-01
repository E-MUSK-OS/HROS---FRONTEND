'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface InteractiveCardProps {
  children: React.ReactNode;
  className?: string;
  href?: string;
  glowColor?: string;
}

/**
 * Card container with cursor-following radial spotlight, border sheen,
 * and subtle 3D perspective tilt on mouse movement.
 */
export function InteractiveCard({
  children,
  className,
  href,
  glowColor = 'rgba(59, 130, 246, 0.18)',
}: InteractiveCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const el = cardRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Subtle 3D tilt (max ±4.5deg)
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const rotateX = ((y - centerY) / centerY) * -4.5;
    const rotateY = ((x - centerX) / centerX) * 4.5;

    el.style.setProperty('--mouse-x', `${x}px`);
    el.style.setProperty('--mouse-y', `${y}px`);
    el.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-4px)`;
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    const el = cardRef.current;
    if (!el) return;
    el.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)';
  };

  const innerContent = (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={cn(
        'relative overflow-hidden rounded-2xl bg-slate-900 border border-slate-800 transition-[transform,border-color,box-shadow] duration-300 ease-out will-change-transform',
        isHovered && 'border-blue-500/45 shadow-[0_18px_40px_-15px_rgba(37,99,235,0.28)]',
        className
      )}
    >
      {/* Cursor-following radial spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: isHovered ? 1 : 0,
          background: `radial-gradient(420px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), ${glowColor}, transparent 45%)`,
        }}
      />

      {/* Subtle top-edge specular highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/40 to-transparent transition-opacity duration-300"
        style={{ opacity: isHovered ? 1 : 0 }}
      />

      {/* Card content */}
      <div className="relative z-10 h-full flex flex-col justify-between">{children}</div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block h-full group focus:outline-none">
        {innerContent}
      </Link>
    );
  }

  return innerContent;
}
