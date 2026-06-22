import { ScheduleSettings } from "./types";

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function minutes(time: string) {
  const [hour = "0", minute = "0"] = time.split(":");
  return Number(hour) * 60 + Number(minute);
}

export function isInsideSchedule(settings: ScheduleSettings, now = new Date()) {
  if (!settings.enabled) return false;

  const local = new Intl.DateTimeFormat("en-US", {
    timeZone: settings.timezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  })
    .formatToParts(now)
    .reduce<Record<string, string>>((acc, part) => {
      acc[part.type] = part.value;
      return acc;
    }, {});

  const day = local.weekday;
  if (!settings.days.includes(day)) return false;

  const current = Number(local.hour) * 60 + Number(local.minute);
  const start = minutes(settings.startTime);
  const end = minutes(settings.endTime);

  if (start === end) return true;
  if (start < end) return current >= start && current <= end;
  return current >= start || current <= end;
}

export function nextRunHint(settings: ScheduleSettings) {
  const days = settings.days.length === 7 ? "every day" : settings.days.join(", ");
  return `${settings.startTime}-${settings.endTime} ${settings.timezone}, ${days}`;
}

export function allDays() {
  return dayNames;
}
