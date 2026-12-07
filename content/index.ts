import type { Course } from '../core/lesson';
import { endspiele } from './courses/endspiele';
import { eroeffnung } from './courses/eroeffnung';
import { grundlagen } from './courses/grundlagen';
import { mattbilder } from './courses/mattbilder';
import { strategie } from './courses/strategie';
import { taktik } from './courses/taktik';

/** Reihenfolge = Reihenfolge in der App. */
export const COURSES: Course[] = [grundlagen, mattbilder, taktik, eroeffnung, strategie, endspiele];
