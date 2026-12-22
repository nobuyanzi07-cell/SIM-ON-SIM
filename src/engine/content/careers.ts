import type { Education } from '../types.ts';

export interface CareerLevel {
  title: string;
  salary: number;
}

export interface Career {
  id: string;
  name: string;
  icon: string;
  minAge: number;
  education: Education;
  smarts: number;
  levels: CareerLevel[];
}

export const CAREERS: Career[] = [
  {
    id: 'retail', name: 'Retail', icon: 'storefront', minAge: 16, education: 'primary', smarts: 0,
    levels: [
      { title: 'Shop assistant', salary: 21000 },
      { title: 'Shift supervisor', salary: 28000 },
      { title: 'Store manager', salary: 43000 },
      { title: 'Regional manager', salary: 68000 },
    ],
  },
  {
    id: 'trades', name: 'Electrical trade', icon: 'flash', minAge: 18, education: 'secondary', smarts: 25,
    levels: [
      { title: 'Apprentice electrician', salary: 26000 },
      { title: 'Electrician', salary: 45000 },
      { title: 'Senior electrician', salary: 62000 },
      { title: 'Contractor', salary: 90000 },
    ],
  },
  {
    id: 'hospitality', name: 'Kitchen', icon: 'restaurant', minAge: 18, education: 'secondary', smarts: 15,
    levels: [
      { title: 'Kitchen porter', salary: 22000 },
      { title: 'Line cook', salary: 31000 },
      { title: 'Sous chef', salary: 47000 },
      { title: 'Head chef', salary: 78000 },
    ],
  },
  {
    id: 'teaching', name: 'Teaching', icon: 'school', minAge: 21, education: 'university', smarts: 40,
    levels: [
      { title: 'Trainee teacher', salary: 33000 },
      { title: 'Teacher', salary: 46000 },
      { title: 'Head of department', salary: 61000 },
      { title: 'Head teacher', salary: 88000 },
    ],
  },
  {
    id: 'software', name: 'Software', icon: 'code-slash', minAge: 21, education: 'university', smarts: 55,
    levels: [
      { title: 'Junior developer', salary: 52000 },
      { title: 'Developer', salary: 78000 },
      { title: 'Senior developer', salary: 115000 },
      { title: 'Engineering director', salary: 175000 },
    ],
  },
  {
    id: 'medicine', name: 'Medicine', icon: 'medkit', minAge: 22, education: 'university', smarts: 70,
    levels: [
      { title: 'Junior doctor', salary: 58000 },
      { title: 'Doctor', salary: 98000 },
      { title: 'Senior doctor', salary: 150000 },
      { title: 'Chief of medicine', salary: 230000 },
    ],
  },
];

export const careerById = (id: string): Career => {
  const career = CAREERS.find((c) => c.id === id);
  if (!career) throw new Error(`Unknown career: ${id}`);
  return career;
};
