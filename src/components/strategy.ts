import type { Strategy } from '@/engine/business.ts';
import type { ChipOption } from './forms.tsx';

/** The four dials that shape a company, shared by the founding and running screens. */
export const STRATEGY: { id: keyof Strategy; label: string; options: ChipOption<number>[] }[] = [
  { id: 'quality', label: 'Quality', options: [{ id: 1, label: 'Basic', detail: 'cheap to make' }, { id: 2, label: 'Good' }, { id: 3, label: 'Best', detail: 'builds a name' }] },
  { id: 'price', label: 'Prices', options: [{ id: 1, label: 'Low', detail: 'more buyers' }, { id: 2, label: 'Fair' }, { id: 3, label: 'High', detail: 'fewer, richer' }] },
  { id: 'wage', label: 'Pay', options: [{ id: 1, label: 'Low', detail: 'hurts reputation' }, { id: 2, label: 'Fair' }, { id: 3, label: 'Generous', detail: 'costs more' }] },
  { id: 'marketing', label: 'Marketing', options: [{ id: 0, label: 'None' }, { id: 1, label: 'Some' }, { id: 2, label: 'Loud' }, { id: 3, label: 'Everywhere' }] },
];
