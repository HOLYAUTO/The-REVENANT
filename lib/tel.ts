export const telHref = (phone: string) => `tel:${phone.replace(/[^0-9+]/g, '')}`;
