import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { TaskWithItem } from '../db/taskRepository';
import { TaskRequirementWithStock } from '../db/taskStockRepository';

// Zorg dat meldingen ook getoond worden terwijl de app openstaat
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/**
 * Vraagt toestemming voor lokale notificaties en maakt het Android-kanaal aan.
 */
export async function ensureNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  if (Platform.OS === 'android') {
    try {
    await Notifications.setNotificationChannelAsync('maintenance-alerts', {
        name: 'Onderhoud & Voorraad',
        importance: Notifications.AndroidImportance.HIGH,
    });
    } catch (err) {
    console.warn('Kon notificatiekanaal niet aanmaken in Expo Go:', err);
    }   
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  return finalStatus === 'granted';
}

/**
 * Stelt alle geplande meldingen opnieuw in op basis van aankomende taken en tekorten.
 */
export async function syncLocalNotifications(
  tasks: TaskWithItem[],
  requirementsMap: Record<number, TaskRequirementWithStock[]>
): Promise<void> {
  if (Platform.OS === 'web') return;

  const granted = await ensureNotificationPermissions();
  if (!granted) return;

  // Verwijder oude geplande meldingen om duplicaten te voorkomen
  await Notifications.cancelAllScheduledNotificationsAsync();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // 1. Plan meldingen voor aankomende taken (op basis van warningDaysBefore)
  for (const task of tasks) {
    const due = new Date(task.nextDueDate + 'T09:00:00');
    const triggerDate = new Date(due);
    triggerDate.setDate(triggerDate.getDate() - task.warningDaysBefore);

    // Alleen toekomstige tijdstippen inplannen
    if (triggerDate.getTime() > Date.now()) {
      const reqs = requirementsMap[task.id] ?? [];
      const hasShortage = reqs.some((r) => r.currentQuantity < r.requiredQuantity);

      await Notifications.scheduleNotificationAsync({
        content: {
          title: hasShortage
            ? `⚠️ Onderhoud binnenkort (+ materiaaltekort)`
            : `🔧 Onderhoud binnenkort: ${task.itemName}`,
          body: hasShortage
            ? `${task.title} staat gepland op ${task.nextDueDate}, maar je komt materiaal tekort.`
            : `${task.title} staat gepland op ${task.nextDueDate}.`,
          data: { itemId: task.itemId },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate
        },
      });
    }
  }

  // 2. Controleer op directe gecombineerde tekorten voor vervallen/binnenkort-taken
  const shortageItems = new Set<string>();
  const totals = new Map<number, { name: string; current: number; required: number }>();

  for (const task of tasks) {
    const due = new Date(task.nextDueDate + 'T00:00:00');
    const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays <= task.warningDaysBefore) {
      const reqs = requirementsMap[task.id] ?? [];
      for (const req of reqs) {
        const cur = totals.get(req.stockItemId);
        if (cur) {
          cur.required += req.requiredQuantity;
        } else {
          totals.set(req.stockItemId, {
            name: req.stockName,
            current: req.currentQuantity,
            required: req.requiredQuantity,
          });
        }
      }
    }
  }

  for (const entry of totals.values()) {
    if (entry.current < entry.required) {
      shortageItems.add(entry.name);
    }
  }

  // Plan een herinnering voor morgenochtend 09:00 als er actuele tekorten zijn
  if (shortageItems.size > 0) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);

    await Notifications.scheduleNotificationAsync({
      content: {
        title: `🛒 ${shortageItems.size} materiaal(en) bijbestellen`,
        body: `Tekort voor aankomend onderhoud: ${Array.from(shortageItems).join(', ')}.`,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: tomorrow
      },
    });
  }
}

/**
 * Stuurt direct (na 2 seconden) een testmelding om notificaties te verifiëren.
 */
export async function sendTestNotification(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  const granted = await ensureNotificationPermissions();
  if (!granted) return false;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: '🔔 Testmelding Onderhoudslogboek',
      body: 'Lokale meldingen voor vervaldatums en tekorten werken!',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 2
    },
  });

  return true;
}