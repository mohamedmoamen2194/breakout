export type NotificationPermissionState =
  | NotificationPermission
  | "unsupported";

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export function browserNotificationsSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermissionState> {
  if (!browserNotificationsSupported()) return "unsupported";
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

let registrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;

export function ensureServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return Promise.resolve(null);
  }

  if (!registrationPromise) {
    registrationPromise = (async () => {
      try {
        const existing = await navigator.serviceWorker.getRegistration();
        const registration =
          existing ?? (await navigator.serviceWorker.register("/sw.js"));

        if (registration.active) return registration;

        const ready = navigator.serviceWorker.ready;
        return await Promise.race([
          ready,
          new Promise<ServiceWorkerRegistration | null>((resolve) => {
            window.setTimeout(() => resolve(registration), 3000);
          }),
        ]);
      } catch {
        registrationPromise = null;
        return null;
      }
    })();
  }

  return registrationPromise;
}

export type BrowserNotificationInput = {
  title: string;
  body?: string;
  href?: string;
  tag?: string;
};

export async function showBrowserNotification(
  input: BrowserNotificationInput,
): Promise<boolean> {
  if (getNotificationPermission() !== "granted") return false;

  const href =
    typeof input.href === "string" && input.href.startsWith("/")
      ? input.href
      : "/";
  const options: NotificationOptions = {
    body: input.body,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: input.tag,
    data: { href },
  };

  try {
    const registration = await ensureServiceWorkerRegistration();
    if (registration) {
      await registration.showNotification(input.title, options);
      return true;
    }
  } catch {
    registrationPromise = null;
  }

  try {
    const notification = new Notification(input.title, options);
    notification.onclick = () => {
      window.focus();
      window.location.assign(href);
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}
