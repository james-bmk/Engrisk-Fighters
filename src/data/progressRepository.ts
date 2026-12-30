import { emptyProgress, type Progress } from '../core/learning/progress';

/**
 * Where learning progress is kept. Phase 2A has a trial version in this browser
 * only. Phase 3 adds a Supabase version, which grades and records on the server.
 */
export interface ProgressRepository {
  readonly kind: 'local-trial' | 'cloud';
  load(): Promise<Progress>;
  save(progress: Progress): Promise<void>;
}

const KEY = 'engrisk-fighters:trial-progress:v1';

export function createLocalProgressRepository(storage: () => Storage): ProgressRepository {
  return {
    kind: 'local-trial',
    async load() {
      try {
        const saved = JSON.parse(storage().getItem(KEY) ?? 'null') as Partial<Progress> | null;
        if (!saved || !Array.isArray(saved.answers) || !Array.isArray(saved.lessons)) return emptyProgress();
        return { ...emptyProgress(), ...saved };
      } catch {
        return emptyProgress(); // blocked or damaged storage: start clean instead of failing
      }
    },
    async save(progress) {
      try {
        storage().setItem(KEY, JSON.stringify(progress));
      } catch {
        // Private windows can refuse storage. The game still works for this session.
      }
    },
  };
}
