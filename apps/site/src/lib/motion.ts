import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Runs before the first paint. Animations are off for people who ask for less motion, and on short
 * landscape screens, where a pinned phone does not fit.
 */
export const MOTION_SCRIPT = `if (!matchMedia('(prefers-reduced-motion: reduce)').matches && innerHeight > 520) document.documentElement.classList.add('anim')`;

export const motionAllowed = () => document.documentElement.classList.contains('anim');

export { gsap, ScrollTrigger, useGSAP };
