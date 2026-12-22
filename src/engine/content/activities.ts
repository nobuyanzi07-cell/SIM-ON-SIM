import type { Effects } from '../types.ts';

export interface Activity {
  id: string;
  name: string;
  note: string;
  icon: string;
  minAge: number;
  cost: number;
  effects: Effects;
  /** Written in the second person for the life feed. */
  lines: string[];
}

export const ACTIVITIES: Activity[] = [
  { id: 'play', name: 'Play outside', note: 'Mud is part of it', icon: 'football', minAge: 3, cost: 0, effects: { health: 2, happiness: 4 }, lines: ['You played outside until you were called in twice.', 'You built a den and defended it all afternoon.'] },
  { id: 'read', name: 'Read a book', note: 'From the library', icon: 'book', minAge: 6, cost: 0, effects: { smarts: 3, happiness: 1 }, lines: ['You finished a book in two sittings.', 'You read past midnight and regretted nothing.'] },
  { id: 'exercise', name: 'Go running', note: 'Three times a week', icon: 'fitness', minAge: 12, cost: 0, effects: { health: 4, looks: 2 }, lines: ['You kept up a running habit all year.', 'You ran your first full lap of the lake.'] },
  { id: 'study', name: 'Take a course', note: 'Evenings, with homework', icon: 'library', minAge: 16, cost: 600, effects: { smarts: 5, happiness: -1 }, lines: ['You finished an evening course.', 'You passed a short course with good marks.'] },
  { id: 'doctor', name: 'See a doctor', note: 'Full check-up', icon: 'medkit', minAge: 18, cost: 450, effects: { health: 7 }, lines: ['You had a full check-up and followed the advice.'] },
  { id: 'style', name: 'New wardrobe', note: 'And a proper haircut', icon: 'shirt', minAge: 16, cost: 900, effects: { looks: 5, happiness: 2 }, lines: ['You replaced most of your wardrobe.'] },
  { id: 'holiday', name: 'Take a holiday', note: 'One week by the sea', icon: 'airplane', minAge: 18, cost: 2800, effects: { happiness: 10, health: 1 }, lines: ['You spent a week by the sea and came back lighter.'] },
];

export const activityById = (id: string): Activity => {
  const activity = ACTIVITIES.find((a) => a.id === id);
  if (!activity) throw new Error(`Unknown activity: ${id}`);
  return activity;
};
