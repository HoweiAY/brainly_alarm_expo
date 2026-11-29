import { getAlarmScheduler } from "@/alarms/AlarmScheduler";
import {
  parseAlarmSnapshot,
  resetAlarm,
  snapshotToQueryParams,
} from "@/alarms/scheduling";
import { playAlarmSound, soundUriFromSnapshot } from "@/alarms/sound";
import type { AlarmSnapshot } from "@/data/types";
import {
  clearDeliveredAlarmNotifications,
  initAlarmNotifications,
} from "@/notifications/AlarmNotifications";
import { useAlarmFiringStore } from "@/store/alarmFiringStore";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { AppState } from "react-native";

let activeActivationId: string | null = null;

function snapshotFromNotificationData(
  data: Record<string, unknown> | undefined,
): AlarmSnapshot | null {
  if (!data) return null;
  return parseAlarmSnapshot(
    data as Record<string, string | string[] | undefined>,
  );
}

function navigateToAlarm(
  router: ReturnType<typeof useRouter>,
  snapshot: AlarmSnapshot,
): void {
  try {
    router.replace({
      pathname: "/alarm",
      params: snapshotToQueryParams(snapshot),
    });
  } catch {
    // The router may not be ready during a cold-launch notification response;
    // the deep-link handler in the root layout covers that path as well.
  }
}

export async function resetOldAlarm(incoming: AlarmSnapshot): Promise<void> {
  const oldSnapshot = useAlarmFiringStore.getState().activeSnapshot;
  if (!oldSnapshot || incoming.alarmId === oldSnapshot.alarmId) return;
  await resetAlarm(oldSnapshot);
}

async function activateAlarmForNotification(
  snapshot: AlarmSnapshot,
  router: ReturnType<typeof useRouter>,
  shouldPlaySound: boolean,
  shouldClearDelivered: boolean,
): Promise<void> {
  if (activeActivationId === snapshot.alarmId) return;
  activeActivationId = snapshot.alarmId;
  try {
    await resetOldAlarm(snapshot);
    const active = useAlarmFiringStore.getState().setActive(snapshot);
    let playbackFailed = false;
    if (shouldPlaySound) {
      try {
        await playAlarmSound(soundUriFromSnapshot(active));
      } catch {
        playbackFailed = true;
      }
    }
    navigateToAlarm(router, active);
    if (shouldClearDelivered && !playbackFailed) {
      void clearDeliveredAlarmNotifications();
    }
  } finally {
    activeActivationId = null;
  }
}

function activateSafely(
  snapshot: AlarmSnapshot,
  router: ReturnType<typeof useRouter>,
  shouldPlaySound: boolean,
  shouldClearDelivered: boolean,
): Promise<boolean> {
  return activateAlarmForNotification(
    snapshot,
    router,
    shouldPlaySound,
    shouldClearDelivered,
  ).then(
    () => true,
    () => false,
  );
}

function consumeLastNotificationResponse(
  router: ReturnType<typeof useRouter>,
): void {
  try {
    const response = Notifications.getLastNotificationResponse();
    if (!response) return;
    const snapshot = snapshotFromNotificationData(
      response.notification.request.content.data as
        Record<string, unknown> | undefined,
    );
    if (!snapshot) return;
    void activateSafely(snapshot, router, true, true).then((activated) => {
      if (!activated) return;
      try {
        // Expo cannot atomically compare and clear; a response can arrive between these calls.
        if (
          Notifications.getLastNotificationResponse()?.notification.request
            .identifier === response.notification.request.identifier
        ) {
          Notifications.clearLastNotificationResponse();
        }
      } catch {}
    });
  } catch {}
}

export function useAlarmNotifications() {
  const router = useRouter();

  useEffect(() => {
    void initAlarmNotifications();
    consumeLastNotificationResponse(router);

    const firedSub = getAlarmScheduler().addListener(
      "onAlarmFired",
      (snapshot) => {
        void activateSafely(snapshot, router, false, false);
      },
    );

    const receivedSub = Notifications.addNotificationReceivedListener(
      (notification) => {
        const snapshot = snapshotFromNotificationData(
          notification.request.content.data as
            Record<string, unknown> | undefined,
        );
        if (!snapshot) return;
        void activateSafely(snapshot, router, true, false);
      },
    );

    const responseSub = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const snapshot = snapshotFromNotificationData(
          response.notification.request.content.data as
            Record<string, unknown> | undefined,
        );
        if (!snapshot) return;
        void activateSafely(snapshot, router, true, true);
      },
    );

    const appStateSub = AppState.addEventListener("change", (state) => {
      if (state === "active") void clearDeliveredAlarmNotifications();
    });

    return () => {
      firedSub.remove();
      receivedSub.remove();
      responseSub.remove();
      appStateSub.remove();
    };
  }, [router]);
}
