import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'

import { monthRange, seasonMonthsOf } from './season-months.ts'

// cspell:disable -- French sample data.
/* eslint-disable @typescript-eslint/no-magic-numbers, sonarjs/no-duplicate-string -- Sample data, whose names repeat between the lists. */
// Indicative values per 100 g, for development only. Diet rank: 0 vegan, 1 vegetarian, 2 pescatarian, 3 omnivore.
const ingredients = ([
  ['Sel', 'spices', 'pinch', 0, 0, 0, 0, 0, 0],
  ['Fleur de sel', 'spices', 'pinch', 0, 0, 0, 0, 0, 0],
  ['Poivre noir', 'spices', 'pinch', 251, 10.4, 64, 3.3, 25.3, 0],
  ['Cannelle', 'spices', 'tsp', 247, 4, 81, 1.2, 53, 0],
  ['Curry en poudre', 'spices', 'tsp', 325, 14, 58, 14, 53, 0],
  ['Cumin', 'spices', 'tsp', 375, 18, 44, 22, 11, 0],
  ['Câpres', 'spices', 'g', 23, 2.4, 4.9, 0.9, 3.2, 0],
  ['Persil', 'produce', 'g', 36, 3, 6.3, 0.8, 3.3, 0],
  ['Poireau', 'produce', 'piece', 61, 1.5, 14.2, 0.3, 1.8, 0],
  ['Oignon', 'produce', 'piece', 40, 1.1, 9.3, 0.1, 1.7, 0],
  ['Ail', 'produce', 'piece', 149, 6.4, 33, 0.5, 2.1, 0],
  ['Carotte', 'produce', 'g', 41, 0.9, 9.6, 0.2, 2.8, 0],
  ['Pomme de terre', 'produce', 'g', 77, 2, 17, 0.1, 2.2, 0],
  ['Tomate', 'produce', 'g', 18, 0.9, 3.9, 0.2, 1.2, 0],
  ['Potimarron', 'produce', 'g', 40, 1, 8, 0.2, 2.5, 0],
  ['Citron', 'produce', 'piece', 29, 1.1, 9.3, 0.3, 2.8, 0],
  ['Céleri', 'produce', 'g', 16, 0.7, 3, 0.2, 1.6, 0],
  ['Champignon de Paris', 'produce', 'g', 22, 3.1, 3.3, 0.3, 1, 0],
  ['Banane', 'produce', 'piece', 89, 1.1, 23, 0.3, 2.6, 0],
  ['Basilic', 'produce', 'g', 23, 3.2, 2.7, 0.6, 1.6, 0],
  ['Courgette', 'produce', 'g', 17, 1.2, 3.1, 0.3, 1, 0],
  ['Épinards', 'produce', 'g', 23, 2.9, 3.6, 0.4, 2.2, 0],
  ['Beurre', 'dairy', 'g', 717, 0.9, 0.1, 81, 0, 1],
  ['Lait', 'dairy', 'ml', 64, 3.3, 4.8, 3.6, 0, 1],
  ['Crème fraîche', 'dairy', 'cl', 292, 2.4, 2.8, 30, 0, 1],
  ['Œuf', 'dairy', 'piece', 143, 12.6, 0.7, 9.5, 0, 1],
  ['Gruyère', 'dairy', 'g', 413, 29.8, 0.4, 32.3, 0, 1],
  ['Fromage frais', 'dairy', 'g', 342, 6, 4, 34, 0, 1],
  ['Mozzarella', 'dairy', 'g', 280, 22, 2.2, 21, 0, 1],
  ['Parmesan', 'dairy', 'g', 431, 38, 4.1, 29, 0, 1],
  ['Yaourt nature', 'dairy', 'g', 61, 3.5, 4.7, 3.3, 0, 1],
  ['Farine de blé', 'grocery', 'g', 364, 10.3, 76.3, 1, 2.7, 0],
  ['Sucre', 'grocery', 'g', 387, 0, 100, 0, 0, 0],
  ['Huile d’olive', 'grocery', 'tbsp', 884, 0, 0, 100, 0, 0],
  ['Riz', 'grocery', 'g', 360, 7, 79, 0.6, 1.3, 0],
  ['Pâtes', 'grocery', 'g', 371, 13, 75, 1.5, 3.2, 0],
  ['Lentilles corail', 'grocery', 'g', 352, 24, 60, 1.1, 11, 0],
  ['Lait de coco', 'grocery', 'cl', 230, 2.3, 6, 24, 2.2, 0],
  ['Vin rouge', 'grocery', 'cl', 85, 0.1, 2.6, 0, 0, 0],
  ['Chocolat noir', 'grocery', 'g', 546, 4.9, 61, 31, 7, 0],
  ['Flocons d’avoine', 'grocery', 'g', 389, 17, 66, 7, 10.6, 0],
  ['Lentilles vertes', 'grocery', 'g', 352, 25, 63, 1.1, 11, 0],
  ['Levure chimique', 'grocery', 'g', 53, 0, 28, 0, 0.2, 0],
  ['Miel', 'grocery', 'tbsp', 304, 0.3, 82, 0, 0.2, 1],
  ['Pignons de pin', 'grocery', 'g', 673, 14, 13, 68, 3.7, 0],
  ['Pois chiches cuits', 'grocery', 'g', 164, 8.9, 27, 2.6, 7.6, 0],
  ['Tahin', 'grocery', 'tbsp', 595, 17, 21, 54, 9.3, 0],
  ['Vinaigre balsamique', 'grocery', 'tbsp', 88, 0.5, 17, 0, 0, 0],
  ['Pain de mie', 'bakery', 'piece', 265, 9, 49, 3.2, 2.7, 1],
  ['Pain de campagne', 'bakery', 'g', 250, 8.5, 50, 1.3, 4, 0],
  ['Pain pita', 'bakery', 'piece', 275, 9, 56, 1.2, 2.2, 0],
  ['Bœuf à braiser', 'butcher', 'g', 250, 26, 0, 15, 0, 3],
  ['Lardons', 'butcher', 'g', 250, 15, 0.5, 21, 0, 3],
  ['Jambon cru', 'butcher', 'g', 195, 27, 0.3, 9, 0, 3],
  ['Poulet', 'butcher', 'g', 215, 18, 0, 15, 0, 3],
  ['Saumon', 'fishmonger', 'g', 208, 20, 0, 13, 0, 2],
  ['Saumon fumé', 'fishmonger', 'g', 117, 18, 0, 4.3, 0, 2],
  ['Petits pois', 'frozen', 'g', 81, 5.4, 14, 0.4, 5.7, 0],
] as const).map(([name, defaultAisleCode, defaultUnitCode, kcal, protein, carbs, fat, fiber, dietRank]) => {
  return {
    name,
    carbs: new Decimal(String(carbs)),
    defaultAisleCode,
    defaultUnitCode,
    dietRank,
    fat: new Decimal(String(fat)),
    fiber: new Decimal(String(fiber)),
    kcal: new Decimal(String(kcal)),
    protein: new Decimal(String(protein)),
  }
})

const allergens = [
  { code: 'GLUTEN', label: 'Gluten' },
  { code: 'LACTOSE', label: 'Lactose' },
]

// Allergens of the catalogue's ingredients, by allergen code.
const ingredientsWith = new Map([
  ['GLUTEN', ['Farine de blé', 'Pâtes', 'Flocons d’avoine', 'Pain de mie', 'Pain de campagne', 'Pain pita']],
  ['LACTOSE', ['Beurre', 'Lait', 'Crème fraîche', 'Gruyère', 'Fromage frais', 'Mozzarella', 'Parmesan', 'Yaourt nature']],
])

const climateZones = [
  { code: 'FR', label: 'France métropolitaine' },
]

/*
 * First and last months in season, by zone. Indicative, as they vary with the region and the year.
 * Left out, so in season all year: imported produce, what keeps for months (carrots, onions, garlic) and the herbs added in small amounts.
 */
const ingredientSeasons = ([
  ['Basilic', 'FR', 5, 9],
  ['Céleri', 'FR', 7, 12],
  ['Courgette', 'FR', 5, 10],
  ['Épinards', 'FR', 9, 5],
  ['Poireau', 'FR', 9, 4],
  ['Potimarron', 'FR', 9, 1],
  ['Tomate', 'FR', 6, 9],
] as const).map(([name, zoneCode, first, last]) => {
  return { name, seasonMonths: seasonMonthsOf(monthRange(first, last)), zoneCode }
})

// Units of the ingredients not measured in every unit of their default unit's dimension.
const unitsOf = new Map<string, string[]>([
  ['Ail', ['g', 'oz', 'piece']],
  ['Banane', ['g', 'kg', 'oz', 'lb', 'piece']],
  ['Beurre', ['g', 'kg', 'oz', 'lb', 'tbsp']],
  ['Cannelle', ['g', 'oz', 'pinch', 'tbsp', 'tsp']],
  ['Citron', ['g', 'oz', 'piece']],
  ['Courgette', ['g', 'kg', 'oz', 'lb', 'piece']],
  ['Cumin', ['g', 'oz', 'pinch', 'tbsp', 'tsp']],
  ['Curry en poudre', ['g', 'oz', 'pinch', 'tbsp', 'tsp']],
  ['Farine de blé', ['g', 'kg', 'oz', 'lb', 'cup', 'tbsp', 'tsp']],
  ['Fleur de sel', ['g', 'oz', 'pinch', 'tsp']],
  ['Flocons d’avoine', ['g', 'kg', 'oz', 'lb', 'cup', 'tbsp']],
  ['Levure chimique', ['g', 'oz', 'tsp']],
  ['Miel', ['g', 'kg', 'oz', 'lb', 'tbsp', 'tsp']],
  ['Oignon', ['g', 'kg', 'oz', 'lb', 'piece']],
  ['Poireau', ['g', 'kg', 'oz', 'lb', 'piece']],
  ['Poivre noir', ['g', 'oz', 'pinch', 'tsp']],
  ['Sel', ['g', 'oz', 'pinch', 'tsp']],
  ['Sucre', ['g', 'kg', 'oz', 'lb', 'cup', 'tbsp', 'tsp']],
  ['Tahin', ['g', 'oz', 'tbsp', 'tsp']],
  ['Tomate', ['g', 'kg', 'oz', 'lb', 'piece']],
])
/* eslint-enable @typescript-eslint/no-magic-numbers, sonarjs/no-duplicate-string */
// cspell:enable

export { allergens, climateZones, ingredients, ingredientSeasons, ingredientsWith, unitsOf }
