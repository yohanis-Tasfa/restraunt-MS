import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface DemoModeState {
  /**
   * When false (default), all staff pages render real database records only.
   * When true, pages display curated sample data so layouts, charts, and workflows can be previewed.
   */
  isDemoMode: boolean;
  setDemoMode: (value: boolean) => void;
  toggleDemoMode: () => void;
}

export const useDemoModeStore = create<DemoModeState>()(
  persist(
    (set) => ({
      isDemoMode: false,
      setDemoMode: (value: boolean) => set({ isDemoMode: value }),
      toggleDemoMode: () => set((state) => ({ isDemoMode: !state.isDemoMode })),
    }),
    {
      name: 'rms-demo-mode',
    }
  )
);
