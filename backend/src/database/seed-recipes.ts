/*
 * Recipes of the development data, and the photos of `assets/photos` by file name.
 * `GET /me/recipes`: A sees their recipes and B1 (saved), newest first; the others of B (not saved) and A4 (deleted) stay hidden.
 */
const USER_A = '019b0000-0000-7000-8000-00000000000a'
const USER_B = '019b0000-0000-7000-8000-00000000000b'

const RECIPE_A1 = '019b0000-0001-7000-8000-000000000001'
const RECIPE_A2 = '019b0000-0002-7000-8000-000000000002'
const RECIPE_B1 = '019b0000-0003-7000-8000-000000000003'
const RECIPE_A3 = '019b0000-0004-7000-8000-000000000004'
const RECIPE_B2 = '019b0000-0005-7000-8000-000000000005'
const RECIPE_A4 = '019b0000-0006-7000-8000-000000000006'
const RECIPE_SALMON_TOASTS = '019b0000-0007-7000-8000-000000000007'
const RECIPE_TOMATO_MOZZARELLA = '019b0000-0008-7000-8000-000000000008'
const RECIPE_LENTIL_SALAD = '019b0000-0009-7000-8000-000000000009'
const RECIPE_PESTO_PASTA = '019b0000-0010-7000-8000-000000000010'
const RECIPE_OMELETTE = '019b0000-0011-7000-8000-000000000011'
const RECIPE_SALMON = '019b0000-0012-7000-8000-000000000012'
const RECIPE_ROAST_CHICKEN = '019b0000-0013-7000-8000-000000000013'
const RECIPE_CHOCOLATE_CAKE = '019b0000-0014-7000-8000-000000000014'
const RECIPE_COOKIES = '019b0000-0015-7000-8000-000000000015'
const RECIPE_PANCAKES = '019b0000-0016-7000-8000-000000000016'
const RECIPE_MUESLI = '019b0000-0017-7000-8000-000000000017'
const RECIPE_HUMMUS = '019b0000-0018-7000-8000-000000000018'

const minutes = (value: number) => {
  return Temporal.Duration.from({ minutes: value })
}

// cspell:disable -- French sample data.
/* eslint-disable @typescript-eslint/no-magic-numbers, sonarjs/no-duplicate-string -- Sample data, whose names repeat between recipes. */
const PHOTO_IDS = {
  'boeuf-bourguignon': '019b0000-0000-7000-8000-000000000701',
  'cookies-chocolat': '019b0000-0000-7000-8000-000000000702',
  'curry-lentilles': '019b0000-0000-7000-8000-000000000703',
  'dish-type-breakfast': '019b0000-0000-7000-8000-000000000704',
  'dish-type-dessert': '019b0000-0000-7000-8000-000000000705',
  'dish-type-main': '019b0000-0000-7000-8000-000000000706',
  'dish-type-snack': '019b0000-0000-7000-8000-000000000707',
  'dish-type-starter': '019b0000-0000-7000-8000-000000000708',
  'farfalle-pesto': '019b0000-0000-7000-8000-000000000709',
  'gateau-chocolat': '019b0000-0000-7000-8000-000000000710',
  'houmous-pita': '019b0000-0000-7000-8000-000000000711',
  'muesli-banane': '019b0000-0000-7000-8000-000000000712',
  'omelette-champignons': '019b0000-0000-7000-8000-000000000713',
  'pancakes-banane': '019b0000-0000-7000-8000-000000000714',
  'poulet-legumes': '019b0000-0000-7000-8000-000000000715',
  'salade-lentilles': '019b0000-0000-7000-8000-000000000716',
  'saumon-courgettes': '019b0000-0000-7000-8000-000000000717',
  'tarte-poireaux': '019b0000-0000-7000-8000-000000000718',
  'tartines-saumon': '019b0000-0000-7000-8000-000000000719',
  'tomates-mozzarella': '019b0000-0000-7000-8000-000000000720',
  'veloute-potimarron': '019b0000-0000-7000-8000-000000000721',
}

const recipes = [
  { createdByUserId: USER_A, id: RECIPE_A1, photoId: PHOTO_IDS['tarte-poireaux'], cookDuration: minutes(40), difficulty: 2, dishTypeCode: 'MAIN', prepDuration: minutes(20), servings: 4, title: 'Tarte aux poireaux' },
  { createdByUserId: USER_A, id: RECIPE_A2, photoId: PHOTO_IDS['veloute-potimarron'], cookDuration: minutes(30), difficulty: 1, dishTypeCode: 'STARTER', prepDuration: minutes(15), servings: 4, title: 'Velouté de potimarron' },
  { createdByUserId: USER_B, id: RECIPE_B1, photoId: PHOTO_IDS['curry-lentilles'], cookDuration: minutes(25), difficulty: 1, dishTypeCode: 'MAIN', prepDuration: minutes(10), servings: 4, title: 'Curry de lentilles corail' },
  { createdByUserId: USER_A, id: RECIPE_A3, photoId: PHOTO_IDS['boeuf-bourguignon'], cookDuration: minutes(180), difficulty: 3, dishTypeCode: 'MAIN', prepDuration: minutes(30), servings: 6, title: 'Bœuf bourguignon' },
  { createdByUserId: USER_B, id: RECIPE_B2, cookDuration: minutes(10), difficulty: 1, dishTypeCode: 'DESSERT', prepDuration: minutes(10), servings: 2, title: 'Pain perdu' },
  { createdByUserId: USER_A, id: RECIPE_A4, cookDuration: minutes(45), deletedAt: Temporal.Now.instant(), difficulty: 2, dishTypeCode: 'MAIN', prepDuration: minutes(20), title: 'Gratin supprimé' },
  { createdByUserId: USER_B, id: RECIPE_SALMON_TOASTS, photoId: PHOTO_IDS['tartines-saumon'], cookDuration: minutes(0), difficulty: 1, dishTypeCode: 'STARTER', prepDuration: minutes(10), servings: 2, title: 'Tartines de saumon fumé' },
  { createdByUserId: USER_B, id: RECIPE_TOMATO_MOZZARELLA, photoId: PHOTO_IDS['tomates-mozzarella'], cookDuration: minutes(0), difficulty: 1, dishTypeCode: 'STARTER', prepDuration: minutes(15), servings: 4, title: 'Tomates, mozzarella et jambon cru' },
  { createdByUserId: USER_B, id: RECIPE_LENTIL_SALAD, photoId: PHOTO_IDS['salade-lentilles'], cookDuration: minutes(25), difficulty: 1, dishTypeCode: 'STARTER', prepDuration: minutes(15), servings: 4, title: 'Salade de lentilles' },
  { createdByUserId: USER_B, id: RECIPE_PESTO_PASTA, photoId: PHOTO_IDS['farfalle-pesto'], cookDuration: minutes(12), description: 'Aussi bonnes tièdes que froides, pour un pique-nique.', difficulty: 1, dishTypeCode: 'MAIN', prepDuration: minutes(15), servings: 4, title: 'Farfalles au pesto et aux tomates' },
  { createdByUserId: USER_A, id: RECIPE_OMELETTE, photoId: PHOTO_IDS['omelette-champignons'], cookDuration: minutes(10), difficulty: 1, dishTypeCode: 'MAIN', prepDuration: minutes(10), servings: 2, title: 'Omelette aux épinards et aux champignons' },
  { createdByUserId: USER_B, id: RECIPE_SALMON, photoId: PHOTO_IDS['saumon-courgettes'], cookDuration: minutes(20), difficulty: 2, dishTypeCode: 'MAIN', prepDuration: minutes(15), servings: 4, title: 'Saumon rôti, courgettes et épinards' },
  { createdByUserId: USER_B, id: RECIPE_ROAST_CHICKEN, photoId: PHOTO_IDS['poulet-legumes'], cookDuration: minutes(75), difficulty: 2, dishTypeCode: 'MAIN', prepDuration: minutes(20), servings: 6, title: 'Poulet rôti aux légumes' },
  { createdByUserId: USER_B, id: RECIPE_CHOCOLATE_CAKE, photoId: PHOTO_IDS['gateau-chocolat'], cookDuration: minutes(30), difficulty: 2, dishTypeCode: 'DESSERT', prepDuration: minutes(20), servings: 8, title: 'Gâteau au chocolat' },
  { createdByUserId: USER_A, id: RECIPE_COOKIES, photoId: PHOTO_IDS['cookies-chocolat'], cookDuration: minutes(12), difficulty: 1, dishTypeCode: 'DESSERT', prepDuration: minutes(20), servings: 6, title: 'Cookies aux pépites de chocolat' },
  { createdByUserId: USER_A, id: RECIPE_PANCAKES, photoId: PHOTO_IDS['pancakes-banane'], cookDuration: minutes(15), difficulty: 1, dishTypeCode: 'BREAKFAST', prepDuration: minutes(10), servings: 4, title: 'Pancakes à la banane' },
  { createdByUserId: USER_B, id: RECIPE_MUESLI, photoId: PHOTO_IDS['muesli-banane'], cookDuration: minutes(0), difficulty: 1, dishTypeCode: 'BREAKFAST', prepDuration: minutes(5), servings: 2, title: 'Muesli à la banane' },
  { createdByUserId: USER_A, id: RECIPE_HUMMUS, photoId: PHOTO_IDS['houmous-pita'], cookDuration: minutes(0), difficulty: 1, dishTypeCode: 'SNACK', prepDuration: minutes(15), servings: 4, title: 'Houmous et pain pita' },
]

// Lines of each recipe as [ingredient name, quantity, unit], in their order.
const recipeLines = [
  [RECIPE_A1, [['Poireau', '3', 'piece'], ['Crème fraîche', '20', 'cl'], ['Œuf', '3', 'piece'], ['Gruyère', '100', 'g'], ['Farine de blé', '250', 'g'], ['Beurre', '125', 'g'], ['Sel', '1', 'pinch']]],
  [RECIPE_A2, [['Potimarron', '1', 'kg'], ['Oignon', '1', 'piece'], ['Crème fraîche', '10', 'cl'], ['Lait', '50', 'cl'], ['Sel', '1', 'pinch']]],
  [RECIPE_B1, [['Lentilles corail', '250', 'g'], ['Lait de coco', '40', 'cl'], ['Oignon', '1', 'piece'], ['Tomate', '400', 'g'], ['Curry en poudre', '2', 'tsp']]],
  [RECIPE_A3, [['Bœuf à braiser', '1.5', 'kg'], ['Vin rouge', '75', 'cl'], ['Lardons', '200', 'g'], ['Carotte', '500', 'g'], ['Oignon', '2', 'piece'], ['Champignon de Paris', '250', 'g']]],
  [RECIPE_B2, [['Pain de mie', '4', 'piece'], ['Œuf', '2', 'piece'], ['Lait', '25', 'cl'], ['Sucre', '30', 'g'], ['Beurre', '20', 'g']]],
  [RECIPE_SALMON_TOASTS, [['Pain de campagne', '200', 'g'], ['Fromage frais', '120', 'g'], ['Saumon fumé', '120', 'g'], ['Câpres', '20', 'g'], ['Citron', '0.5', 'piece']]],
  [RECIPE_TOMATO_MOZZARELLA, [['Tomate', '600', 'g'], ['Mozzarella', '250', 'g'], ['Jambon cru', '80', 'g'], ['Basilic', '15', 'g'], ['Huile d’olive', '2', 'tbsp'], ['Vinaigre balsamique', '1', 'tbsp'], ['Sel', '1', 'pinch']]],
  [RECIPE_LENTIL_SALAD, [['Lentilles vertes', '250', 'g'], ['Tomate', '200', 'g'], ['Carotte', '100', 'g'], ['Oignon', '1', 'piece'], ['Persil', '20', 'g'], ['Huile d’olive', '3', 'tbsp'], ['Vinaigre balsamique', '1', 'tbsp'], ['Sel', '1', 'pinch']]],
  [RECIPE_PESTO_PASTA, [['Pâtes', '400', 'g'], ['Basilic', '60', 'g'], ['Pignons de pin', '40', 'g'], ['Parmesan', '60', 'g'], ['Ail', '1', 'piece'], ['Huile d’olive', '6', 'tbsp'], ['Tomate', '250', 'g']]],
  [RECIPE_OMELETTE, [['Œuf', '5', 'piece'], ['Champignon de Paris', '150', 'g'], ['Épinards', '100', 'g'], ['Pignons de pin', '20', 'g'], ['Beurre', '20', 'g'], ['Sel', '1', 'pinch'], ['Poivre noir', '1', 'pinch']]],
  [RECIPE_SALMON, [['Saumon', '600', 'g'], ['Courgette', '400', 'g'], ['Épinards', '300', 'g'], ['Tomate', '100', 'g'], ['Citron', '1', 'piece'], ['Huile d’olive', '3', 'tbsp'], ['Sel', '1', 'pinch']]],
  [RECIPE_ROAST_CHICKEN, [['Poulet', '1.6', 'kg'], ['Pomme de terre', '800', 'g'], ['Carotte', '400', 'g'], ['Oignon', '2', 'piece'], ['Céleri', '150', 'g'], ['Huile d’olive', '3', 'tbsp'], ['Sel', '2', 'pinch'], ['Poivre noir', '1', 'pinch']]],
  [RECIPE_CHOCOLATE_CAKE, [['Chocolat noir', '250', 'g'], ['Beurre', '150', 'g'], ['Sucre', '150', 'g'], ['Farine de blé', '120', 'g'], ['Œuf', '4', 'piece'], ['Levure chimique', '8', 'g']]],
  [RECIPE_COOKIES, [['Farine de blé', '220', 'g'], ['Beurre', '120', 'g'], ['Sucre', '130', 'g'], ['Chocolat noir', '150', 'g'], ['Œuf', '1', 'piece'], ['Levure chimique', '5', 'g'], ['Fleur de sel', '1', 'pinch']]],
  [RECIPE_PANCAKES, [['Farine de blé', '200', 'g'], ['Lait', '25', 'cl'], ['Œuf', '2', 'piece'], ['Banane', '2', 'piece'], ['Levure chimique', '8', 'g'], ['Beurre', '20', 'g'], ['Miel', '3', 'tbsp']]],
  [RECIPE_MUESLI, [['Flocons d’avoine', '100', 'g'], ['Yaourt nature', '250', 'g'], ['Banane', '1', 'piece'], ['Miel', '1', 'tbsp'], ['Cannelle', '0.5', 'tsp']]],
  [RECIPE_HUMMUS, [['Pois chiches cuits', '400', 'g'], ['Tahin', '3', 'tbsp'], ['Citron', '1', 'piece'], ['Ail', '1', 'piece'], ['Cumin', '0.5', 'tsp'], ['Huile d’olive', '2', 'tbsp'], ['Sel', '1', 'pinch'], ['Pain pita', '4', 'piece']]],
] as const

// Steps of each recipe as [instruction, minutes], in their order.
const recipeSteps = [
  [RECIPE_SALMON_TOASTS, [
    ['Tranchez le pain et faites-le griller.', 3],
    ['Tartinez de fromage frais, puis posez le saumon fumé.', null],
    ['Parsemez de câpres et arrosez d’un filet de citron.', null],
  ]],
  [RECIPE_TOMATO_MOZZARELLA, [
    ['Coupez les tomates et la mozzarella en tranches.', null],
    ['Alternez-les sur un plat avec le basilic et le jambon.', null],
    ['Assaisonnez d’huile d’olive, de vinaigre balsamique et de sel.', null],
  ]],
  [RECIPE_LENTIL_SALAD, [
    ['Faites cuire les lentilles dans de l’eau non salée, puis égouttez-les.', 25],
    ['Coupez les tomates, la carotte et l’oignon en petits dés.', null],
    ['Mélangez le tout avec le persil, l’huile et le vinaigre, puis salez.', null],
  ]],
  [RECIPE_PESTO_PASTA, [
    ['Mixez le basilic, les pignons, le parmesan, l’ail et l’huile d’olive.', null],
    ['Faites cuire les pâtes dans une grande casserole d’eau salée.', 11],
    ['Égouttez-les, mélangez-les au pesto et ajoutez les tomates coupées en deux.', null],
  ]],
  [RECIPE_OMELETTE, [
    ['Faites dorer les champignons émincés dans la moitié du beurre.', 5],
    ['Ajoutez les épinards et les pignons, laissez fondre, puis réservez.', 2],
    ['Battez les œufs, salez, poivrez et versez-les dans la poêle avec le reste du beurre.', 3],
    ['Garnissez l’omelette et repliez-la.', null],
  ]],
  [RECIPE_SALMON, [
    ['Préchauffez le four à 200 °C et coupez les courgettes en dés.', null],
    ['Enfournez le saumon arrosé d’huile d’olive et de citron.', 12],
    ['Faites sauter les courgettes, puis ajoutez les épinards et la tomate.', 8],
    ['Servez le saumon sur les légumes.', null],
  ]],
  [RECIPE_ROAST_CHICKEN, [
    ['Préchauffez le four à 200 °C. Coupez les légumes en morceaux et étalez-les dans un grand plat.', null],
    ['Ouvrez le poulet à plat, posez-le sur les légumes, arrosez d’huile, salez et poivrez.', null],
    ['Enfournez, en arrosant le poulet de son jus à mi-cuisson.', 75],
    ['Laissez reposer avant de découper.', 10],
  ]],
  [RECIPE_CHOCOLATE_CAKE, [
    ['Préchauffez le four à 180 °C. Faites fondre le chocolat et le beurre.', 5],
    ['Fouettez les œufs et le sucre, puis ajoutez le chocolat fondu.', null],
    ['Incorporez la farine et la levure, puis versez dans un moule beurré.', null],
    ['Enfournez : le cœur doit rester moelleux.', 30],
  ]],
  [RECIPE_COOKIES, [
    ['Mélangez le beurre mou et le sucre, puis ajoutez l’œuf.', null],
    ['Incorporez la farine, la levure, la fleur de sel et le chocolat haché.', null],
    ['Formez des boules et laissez-les au frais.', 30],
    ['Enfournez à 180 °C : les bords doivent à peine dorer.', 12],
  ]],
  [RECIPE_PANCAKES, [
    ['Fouettez la farine, la levure, les œufs et le lait, puis ajoutez une banane écrasée.', null],
    ['Laissez reposer la pâte.', 10],
    ['Faites cuire de petites louches de pâte dans une poêle beurrée, une à deux minutes par face.', null],
    ['Servez avec le reste de la banane en rondelles et le miel.', null],
  ]],
  [RECIPE_MUESLI, [
    ['Répartissez le yaourt dans deux bols et ajoutez la banane en rondelles.', null],
    ['Couvrez de flocons d’avoine, puis de miel et de cannelle.', null],
  ]],
  [RECIPE_HUMMUS, [
    ['Mixez les pois chiches, le tahin, le jus du citron, l’ail, le cumin et le sel.', null],
    ['Ajoutez un peu d’eau froide jusqu’à une texture lisse, puis l’huile d’olive.', null],
    ['Servez avec les pains pita réchauffés et coupés en morceaux.', null],
  ]],
] as const
/* eslint-enable @typescript-eslint/no-magic-numbers, sonarjs/no-duplicate-string */
// cspell:enable

export { PHOTO_IDS, RECIPE_A1, RECIPE_A2, RECIPE_B1, RECIPE_COOKIES, RECIPE_PANCAKES, RECIPE_ROAST_CHICKEN, recipeLines, recipes, recipeSteps, USER_A, USER_B }
