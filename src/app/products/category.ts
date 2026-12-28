import { Cake, Cookie, IceCream, Utensils } from 'lucide-react';

const CATEGORIES = [
  { icon: Cake, label: 'Pastelería', words: ['torta', 'cake', 'pastel', 'pie', 'tart'] },
  { icon: Cookie, label: 'Galletería', words: ['cookie', 'galleta', 'polvorosa', 'alfajor'] },
  { icon: IceCream, label: 'Postres', words: ['brownie', 'helado', 'postre', 'mousse', 'copa', 'trufa', 'quesillo'] },
];

/** Categoría orientativa según el nombre del producto. */
export function productCategory(name: string) {
  const lower = name.toLowerCase();
  return CATEGORIES.find(({ words }) => words.some((word) => lower.includes(word))) ?? { icon: Utensils, label: 'Otros' };
}
