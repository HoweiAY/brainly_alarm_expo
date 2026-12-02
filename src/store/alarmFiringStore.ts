import { isSameTrigger, resolveActiveSnapshot } from "@/alarms/activeSnapshot";
import {
  clearPersistedActiveAlarm,
  getPersistedActiveAlarm,
  persistActiveAlarm,
} from "@/data/activeAlarm";
import { normalizeActiveAlarmPayload } from "@/data/legacyPayloads";
import type { ActiveAlarmSnapshot, AlarmSnapshot } from "@/data/types";
import dayjs from "dayjs";
import { create } from "zustand";

interface AlarmFiringStoreState {
  activeSnapshot: ActiveAlarmSnapshot | null;
  activatedAt: number | null;
  loaded: boolean;
  setActive: (
    snapshot: AlarmSnapshot | ActiveAlarmSnapshot,
  ) => ActiveAlarmSnapshot;
  clearActive: () => void;
  init: () => Promise<void>;
}

let activationVersion = 0;

export const useAlarmFiringStore = create<AlarmFiringStoreState>(
  (set, get) => ({
    activeSnapshot: null,
    activatedAt: null,
    loaded: false,
    setActive: (snapshot) => {
      activationVersion++;
      const now = dayjs().valueOf();
      const { activeSnapshot, activatedAt } = get();
      const current =
        activeSnapshot && activatedAt !== null
          ? { snapshot: activeSnapshot, activatedAt }
          : null;
      const resolved = resolveActiveSnapshot(snapshot, current, now);
      const activation = {
        snapshot: resolved,
        activatedAt: isSameTrigger(snapshot, current, now)
          ? current.activatedAt
          : now,
      };
      set({
        activeSnapshot: activation.snapshot,
        activatedAt: activation.activatedAt,
      });
      void persistActiveAlarm(activation);
      return activation.snapshot;
    },
    clearActive: () => {
      activationVersion++;
      set({ activeSnapshot: null, activatedAt: null });
      void clearPersistedActiveAlarm();
    },
    init: async () => {
      if (get().loaded) return;
      const version = activationVersion;
      const persisted = await getPersistedActiveAlarm();
      if (get().loaded) return;
      if (version !== activationVersion) {
        set({ loaded: true });
        return;
      }
      const activation = persisted
        ? normalizeActiveAlarmPayload(persisted)
        : null;
      set({
        activeSnapshot: activation
          ? resolveActiveSnapshot(activation.snapshot, null, dayjs().valueOf())
          : null,
        activatedAt: activation?.activatedAt ?? null,
        loaded: true,
      });
    },
  }),
);
