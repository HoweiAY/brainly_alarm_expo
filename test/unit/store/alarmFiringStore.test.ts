import type { AlarmSnapshot } from "@/data/types";
import { useAlarmFiringStore as store } from "@/store/alarmFiringStore";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";

let mockPersisted: unknown = null;
const mockPersistActiveAlarm = jest.fn(async (_activation: unknown) => {});

jest.mock("@/data/activeAlarm", () => ({
  persistActiveAlarm: (activation: unknown) =>
    mockPersistActiveAlarm(activation),
  clearPersistedActiveAlarm: async () => {},
  getPersistedActiveAlarm: async () => mockPersisted,
}));

const snapshot: AlarmSnapshot = {
  alarmId: "alarm-1",
  weekday: 0,
  hour: 8,
  minute: 30,
  task: "Random",
  roundCount: 2,
  difficulty: "Normal",
  sound: "Default",
  snooze: true,
  enabled: true,
  isSnoozed: false,
  notificationTitle: "Time to wake up!",
  notificationBody: "Click to disable the alarm.",
};

beforeEach(() => {
  store.setState({ activeSnapshot: null, activatedAt: null, loaded: false });
  mockPersisted = null;
  mockPersistActiveAlarm.mockClear();
});

describe("alarm firing store", () => {
  it("resolves and persists a Random task on activation", async () => {
    const active = store.getState().setActive(snapshot);

    expect(active.task).toBe("Random");
    expect(active.resolvedTask).not.toBe("None");
    expect(store.getState().activeSnapshot).toEqual(active);
    expect(mockPersistActiveAlarm).toHaveBeenCalledWith({
      snapshot: active,
      activatedAt: store.getState().activatedAt,
    });
  });

  it("reuses the draw for a duplicate delivery of the same trigger", async () => {
    const first = store.getState().setActive(snapshot);

    for (let i = 0; i < 20; i++) {
      expect(store.getState().setActive(snapshot).resolvedTask).toBe(
        first.resolvedTask,
      );
    }
  });

  it("draws again after the active alarm is cleared", async () => {
    const random = jest.spyOn(Math, "random");
    random.mockReturnValue(0);
    expect(store.getState().setActive(snapshot).resolvedTask).toBe("Memory");

    store.getState().clearActive();
    random.mockReturnValue(0.99);
    expect(
      store.getState().setActive({ ...snapshot, isSnoozed: true }).resolvedTask,
    ).toBe("Shake phone");
    random.mockRestore();
  });

  it("restores a persisted activation and its resolved task", async () => {
    const activatedAt = 1_700_000_000_000;
    mockPersisted = {
      snapshot: { ...snapshot, task: "Math", resolvedTask: "Math" },
      activatedAt,
    };

    await store.getState().init();

    expect(store.getState().activeSnapshot?.resolvedTask).toBe("Math");
    expect(store.getState().activatedAt).toBe(activatedAt);
  });

  it("restores a legacy persisted snapshot row", async () => {
    mockPersisted = { ...snapshot, task: "Math" };

    await store.getState().init();

    expect(store.getState().activeSnapshot).toEqual({
      ...snapshot,
      task: "Math",
      resolvedTask: "Math",
    });
    expect(store.getState().activatedAt).toBe(0);
    expect(store.getState().loaded).toBe(true);
  });

  it("keeps an activation that started while hydration was in progress", async () => {
    mockPersisted = {
      snapshot: { ...snapshot, alarmId: "alarm-old", resolvedTask: "Math" },
      activatedAt: 1_700_000_000_000,
    };

    const hydration = store.getState().init();
    const active = store.getState().setActive(snapshot);
    const activatedAt = store.getState().activatedAt;
    await hydration;

    expect(store.getState().activeSnapshot).toEqual(active);
    expect(store.getState().activatedAt).toBe(activatedAt);
    expect(store.getState().loaded).toBe(true);
  });

  it("keeps a clear that happened while hydration was in progress", async () => {
    mockPersisted = {
      snapshot: { ...snapshot, resolvedTask: "Math" },
      activatedAt: 1_700_000_000_000,
    };

    const hydration = store.getState().init();
    store.getState().clearActive();
    await hydration;

    expect(store.getState().activeSnapshot).toBeNull();
    expect(store.getState().activatedAt).toBeNull();
    expect(store.getState().loaded).toBe(true);
  });

  it("keeps the resolved task of a legacy active snapshot row", async () => {
    mockPersisted = { ...snapshot, resolvedTask: "Shake phone" };

    await store.getState().init();

    expect(store.getState().activeSnapshot?.resolvedTask).toBe("Shake phone");
    expect(store.getState().activatedAt).toBe(0);
  });
});
