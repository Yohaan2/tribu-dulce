/** Los importes se suman en céntimos enteros para no arrastrar decimales. */
export const toCents = (amount: number) => Math.round((amount + Number.EPSILON) * 100);
export const fromCents = (cents: number) => cents / 100;
export const roundMoney = (amount: number) => fromCents(toCents(amount));
