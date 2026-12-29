// Só avisos locais (funcionam no Expo Go).
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';

import type { planReminders } from '../domain/reminders';

export type ReminderPermission = 'granted' | 'denied' | 'undetermined';

export const remindersSupported: boolean = true;

const CHANNEL_ID = 'task-reminders';

// Sem o handler, o aviso não aparece com o app aberto.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// O Android pode informar "negada" antes do primeiro pedido, com canAskAgain verdadeiro.
let asked = false;
let queue: Promise<unknown> = Promise.resolve();

function toPermission(response: Notifications.NotificationPermissionsStatus): ReminderPermission {
  if (response.granted || response.ios?.status === IosAuthorizationStatus.PROVISIONAL) {
    return 'granted';
  }
  if (response.status === 'undetermined' || (response.canAskAgain && !asked)) return 'undetermined';
  return 'denied';
}

// No Expo Go (SDK 58) a API de canais do Android falha; sem canal, o aviso usa o canal padrão.
async function createChannel(): Promise<string | undefined> {
  if (Platform.OS !== 'android') return undefined;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Lembretes de tarefas',
      importance: AndroidImportance.HIGH,
    });
    return CHANNEL_ID;
  } catch {
    console.warn('Canal de notificação indisponível; usando o canal padrão.');
    return undefined;
  }
}

export async function getPermission(): Promise<ReminderPermission> {
  return toPermission(await Notifications.getPermissionsAsync());
}

export async function requestPermission(): Promise<ReminderPermission> {
  // O Android 13+ só mostra o pedido depois que existe um canal.
  await createChannel();
  const response = await Notifications.requestPermissionsAsync();
  asked = true;
  return toPermission(response);
}

/** Substitui todos os avisos agendados pelos informados. */
export function syncReminders(planned: ReturnType<typeof planReminders>): Promise<void> {
  const run = async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (planned.length === 0) return;
    const channelId = await createChannel();
    const results = await Promise.allSettled(
      planned.map(({ taskId, title, body, date }) =>
        Notifications.scheduleNotificationAsync({
          identifier: taskId,
          content: { title, body },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date,
            channelId,
          },
        }),
      ),
    );
    const failed = results.find((result) => result.status === 'rejected');
    if (failed) throw new Error('Falha ao agendar aviso', { cause: failed.reason });
  };
  // A falha anterior já foi entregue a quem chamou; a fila segue.
  const result = queue.then(run, run);
  queue = result;
  return result;
}
