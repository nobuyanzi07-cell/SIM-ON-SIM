import { create } from 'zustand';
import { getRepository } from '@/db/index.ts';
import type { LifeSummary } from '@/db/repository.ts';
import { createLife, type NewLifeOptions } from '@/engine/engine.ts';
import { continueAsChild } from '@/engine/family.ts';
import type { ActionResult, GameState } from '@/engine/types.ts';

interface GameStore {
  status: 'loading' | 'ready' | 'error';
  life: GameState | null;
  lives: LifeSummary[];
  notice: { id: number; text: string; tone: 'good' | 'bad' } | null;
  start: () => Promise<void>;
  newLife: (options: Omit<NewLifeOptions, 'id' | 'seed'>) => Promise<boolean>;
  /** After a death, carries on as one of the children. The old life stays in the saves. */
  continueFamily: (childId: string) => Promise<boolean>;
  openLife: (id: string) => Promise<boolean>;
  deleteLife: (id: string) => Promise<void>;
  refreshLives: () => Promise<void>;
  /** Runs one engine action, shows its result and saves. Every change to a life goes through here. */
  act: (action: (state: GameState) => ActionResult, options?: { quiet?: boolean }) => boolean;
  dismissNotice: () => void;
}

let noticeId = 0;
const makeId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const makeNotice = (text: string, tone: 'good' | 'bad') => ({ id: ++noticeId, text, tone });

export const useGame = create<GameStore>((set, get) => {
  const save = async (life: GameState) => {
    try {
      await (await getRepository()).save(life);
      return true;
    } catch (error) {
      console.error('Save failed', error);
      set({ notice: makeNotice('Your progress could not be saved.', 'bad') });
      return false;
    }
  };

  return {
    status: 'loading',
    life: null,
    lives: [],
    notice: null,

    start: async () => {
      set({ status: 'loading' });
      try {
        const repo = await getRepository();
        const life = await repo.loadActive();
        set({ status: 'ready', life, lives: await repo.list() });
      } catch (error) {
        console.error('Could not open saves', error);
        set({ status: 'error' });
      }
    },

    newLife: async (options) => {
      const now = Date.now();
      const seed = (now ^ Math.floor(Math.random() * 0x7fffffff)) | 0;
      const life = createLife({ ...options, seed, id: makeId() });
      if (!(await save(life))) return false;
      set({ life, notice: null });
      await get().refreshLives();
      return true;
    },

    continueFamily: async (childId) => {
      const { life } = get();
      const result = life ? continueAsChild(life, childId, makeId()) : null;
      if (!result?.ok) {
        if (result) set({ notice: makeNotice(result.reason, 'bad') });
        return false;
      }
      if (!(await save(result.state))) return false;
      set({ life: result.state, notice: makeNotice(result.message, 'good') });
      await get().refreshLives();
      return true;
    },

    openLife: async (id) => {
      try {
        const life = await (await getRepository()).load(id);
        if (!life) return false;
        set({ life, notice: null });
        return await save(life);
      } catch (error) {
        console.error('Could not open that life', error);
        set({ notice: makeNotice('That life could not be opened.', 'bad') });
        return false;
      }
    },

    deleteLife: async (id) => {
      try {
        await (await getRepository()).remove(id);
        if (get().life?.id === id) set({ life: null });
        await get().refreshLives();
      } catch (error) {
        console.error('Could not delete that life', error);
        set({ notice: makeNotice('That life could not be deleted.', 'bad') });
      }
    },

    refreshLives: async () => {
      try {
        set({ lives: await (await getRepository()).list() });
      } catch (error) {
        console.error('Could not list lives', error);
      }
    },

    act: (action, options) => {
      const { life } = get();
      if (!life) return false;
      const result = action(life);
      if (!result.ok) {
        set({ notice: makeNotice(result.reason, 'bad') });
        return false;
      }
      set({ life: result.state, notice: options?.quiet ? null : makeNotice(result.message, 'good') });
      void save(result.state);
      return true;
    },

    dismissNotice: () => set({ notice: null }),
  };
});
