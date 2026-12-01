import type { AlarmSnapshot } from "@/data/types";
import { useAlarmNotifications } from "@/hooks/useAlarmNotifications";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";

type Response = {
  notification: {
    request: { identifier: string; content: { data: AlarmSnapshot } };
  };
};

const snapshot: AlarmSnapshot = {
  alarmId: "alarm-b",
  weekday: 0,
  hour: 8,
  minute: 30,
  task: "Math",
  roundCount: 1,
  difficulty: "Normal",
  sound: "Default",
  snooze: true,
  enabled: true,
  isSnoozed: false,
  notificationTitle: "Time to wake up!",
  notificationBody: "Click to disable the alarm.",
};

const response = (identifier: string, alarmId: string): Response => ({
  notification: {
    request: {
      identifier,
      content: { data: { ...snapshot, alarmId } },
    },
  },
});

let mockLastResponse: Response | null;
let mockResponseListener: (value: Response) => void;
const mockClearResponse = jest.fn();
const mockResetAlarm = jest.fn<() => Promise<void>>();
const mockSetActive = jest.fn((value: AlarmSnapshot) => value);
const mockRemove = jest.fn();
const mockReplace = jest.fn();
const mockPlayAlarmSound = jest.fn<() => Promise<void>>();
const mockClearDelivered = jest.fn<() => Promise<void>>();

jest.mock("react", () => ({
  useEffect: (effect: () => void) => effect(),
}));
jest.mock("react-native", () => ({
  AppState: { addEventListener: () => ({ remove: mockRemove }) },
}));
jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace }),
}));
jest.mock("expo-notifications", () => ({
  getLastNotificationResponse: () => mockLastResponse,
  clearLastNotificationResponse: () => mockClearResponse(),
  addNotificationReceivedListener: () => ({ remove: mockRemove }),
  addNotificationResponseReceivedListener: (
    listener: (value: Response) => void,
  ) => {
    mockResponseListener = listener;
    return { remove: mockRemove };
  },
}));
jest.mock("@/alarms/AlarmScheduler", () => ({
  getAlarmScheduler: () => ({
    addListener: () => ({ remove: mockRemove }),
  }),
}));
jest.mock("@/alarms/scheduling", () => ({
  parseAlarmSnapshot: (data: AlarmSnapshot) => data,
  resetAlarm: () => mockResetAlarm(),
  snapshotToQueryParams: () => ({}),
}));
jest.mock("@/alarms/sound", () => ({
  playAlarmSound: () => mockPlayAlarmSound(),
  soundUriFromSnapshot: () => null,
}));
jest.mock("@/notifications/AlarmNotifications", () => ({
  clearDeliveredAlarmNotifications: () => mockClearDelivered(),
  initAlarmNotifications: async () => {},
}));
jest.mock("@/store/alarmFiringStore", () => ({
  useAlarmFiringStore: {
    getState: () => ({
      activeSnapshot: { ...snapshot, alarmId: "alarm-old" },
      setActive: mockSetActive,
    }),
  },
}));

const flushPromises = () =>
  new Promise<void>((resolve) => setImmediate(resolve));

beforeEach(() => {
  mockLastResponse = response("notification-b", "alarm-b");
  mockClearResponse.mockClear();
  mockResetAlarm.mockReset();
  mockSetActive.mockClear();
  mockReplace.mockClear();
  mockPlayAlarmSound.mockReset();
  mockPlayAlarmSound.mockResolvedValue();
  mockClearDelivered.mockClear();
  mockResetAlarm.mockResolvedValue();
});

describe("last notification response recovery", () => {
  it("clears the response after successful activation if it is still current", async () => {
    useAlarmNotifications();
    await flushPromises();

    expect(mockSetActive).toHaveBeenCalledWith(snapshot);
    expect(mockClearResponse).toHaveBeenCalledTimes(1);
  });

  it("preserves a newer response when its activation fails before the older one succeeds", async () => {
    let finishReset!: () => void;
    mockResetAlarm
      .mockImplementationOnce(
        () => new Promise<void>((resolve) => (finishReset = resolve)),
      )
      .mockRejectedValueOnce(new Error("reset failed"));

    useAlarmNotifications();
    mockLastResponse = response("notification-c", "alarm-c");
    mockResponseListener(mockLastResponse);
    await flushPromises();

    expect(mockSetActive).not.toHaveBeenCalled();
    finishReset();
    await flushPromises();

    expect(mockSetActive).toHaveBeenCalledWith(snapshot);
    expect(mockClearResponse).not.toHaveBeenCalled();
    expect(mockLastResponse.notification.request.identifier).toBe(
      "notification-c",
    );
  });

  it("does not clear a response if activation fails", async () => {
    mockResetAlarm.mockRejectedValueOnce(new Error("reset failed"));

    useAlarmNotifications();
    await flushPromises();

    expect(mockSetActive).not.toHaveBeenCalled();
    expect(mockClearResponse).not.toHaveBeenCalled();
  });

  it("navigates and clears the response but keeps delivered notifications when playback fails", async () => {
    mockPlayAlarmSound.mockRejectedValueOnce(new Error("playback failed"));

    useAlarmNotifications();
    await flushPromises();

    expect(mockSetActive).toHaveBeenCalledWith(snapshot);
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/alarm",
      params: {},
    });
    expect(mockClearDelivered).not.toHaveBeenCalled();
    expect(mockClearResponse).toHaveBeenCalledTimes(1);
  });

  it("does not clear if the response is already gone", async () => {
    useAlarmNotifications();
    mockLastResponse = null;
    await flushPromises();

    expect(mockClearResponse).not.toHaveBeenCalled();
  });
});
