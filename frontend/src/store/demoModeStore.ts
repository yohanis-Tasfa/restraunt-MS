import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Set VITE_ENABLE_DEMO_MODE=false in production builds for live paying restaurants
 * to hide the Demo Data toggle and guarantee only real database records are shown.
 */
export const isDemoModeEnabled = import.meta.env.VITE_ENABLE_DEMO_MODE !== 'false';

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
      setDemoMode: (value: boolean) =>
        set({ isDemoMode: isDemoModeEnabled ? value : false }),
      toggleDemoMode: () =>
        set((state) => ({
          isDemoMode: isDemoModeEnabled ? !state.isDemoMode : false,
        })),
    }),
    {
      name: 'rms-demo-mode',
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<DemoModeState> | undefined;
        return {
          ...currentState,
          ...persisted,
          isDemoMode: isDemoModeEnabled ? Boolean(persisted?.isDemoMode) : false,
        };
      },
    }
  )
);
