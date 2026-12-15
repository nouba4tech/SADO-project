export function whatsappLink(number: string, text?: string) {
  return `https://wa.me/${number.replace(/[^0-9]/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

// Les liens saisis par les vendeurs ne sont affichés que s'ils sont en http(s).
export function safeHttpUrl(value: string | null | undefined) {
  return value && /^https?:\/\//i.test(value) ? value : null;
}
