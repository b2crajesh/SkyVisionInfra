export function isDateInRange(value: string, from: string, to: string): boolean {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const localDate = `${year}-${month}-${day}`;

  return (!from || localDate >= from) && (!to || localDate <= to);
}
