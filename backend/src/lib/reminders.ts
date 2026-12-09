export function computeRemindAt(startsAt: Date) {
  const oneDayBefore = new Date(startsAt.getTime() - 24 * 60 * 60 * 1000);
  const now = new Date();
  if (oneDayBefore.getTime() > now.getTime()) return oneDayBefore;
  const oneHourBefore = new Date(startsAt.getTime() - 60 * 60 * 1000);
  if (oneHourBefore.getTime() > now.getTime()) return oneHourBefore;
  return new Date(now.getTime() + 15 * 60 * 1000);
}