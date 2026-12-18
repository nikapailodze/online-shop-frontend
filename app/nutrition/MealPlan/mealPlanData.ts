/*
 * Food groups, portion sizes and daily portion patterns for the meal plan.
 *
 * Daily patterns follow the USDA Dietary Guidelines 2020-2025 "Healthy
 * U.S.-Style Dietary Pattern" (cup / ounce equivalents), converted to
 * simple portions:
 *   vegetables, fruit -> 1 portion = 1/2 cup-equivalent (about 80 g)
 *   grains, protein   -> 1 portion = 1 ounce-equivalent
 *   dairy             -> 1 portion = 1 cup-equivalent
 *   fats & oils       -> 1 portion = 1 teaspoon (5 g)
 */

export type GroupId = "veg" | "fruit" | "grains" | "protein" | "dairy" | "fats";
export type Unit = "g" | "ml" | "pcs";

export type Text = { en: string; ka: string };

export type FoodGroup = {
  id: GroupId;
  name: Text;
  portion: Text; // what one portion means
  color: string; // site primary colour
  tint: string; // light tint of the primary colour
};

export type FoodItem = {
  id: string;
  group: GroupId;
  name: Text;
  portion: Text; // household measure for one portion
  amount: number; // amount to buy for one portion
  unit: Unit;
};

export const FOOD_GROUPS: FoodGroup[] = [
  {
    id: "veg",
    name: { en: "Vegetables", ka: "ბოსტნეული" },
    portion: { en: "1 portion ≈ 80 g", ka: "1 ულუფა ≈ 80 გ" },
    color: "#6ba0ed",
    tint: "#edf3fc",
  },
  {
    id: "fruit",
    name: { en: "Fruit", ka: "ხილი" },
    portion: { en: "1 portion ≈ 80 g", ka: "1 ულუფა ≈ 80 გ" },
    color: "#6ba0ed",
    tint: "#edf3fc",
  },
  {
    id: "grains",
    name: { en: "Grains", ka: "მარცვლეული" },
    portion: { en: "1 portion = 1 slice of bread", ka: "1 ულუფა = 1 ნაჭერი პური" },
    color: "#6ba0ed",
    tint: "#edf3fc",
  },
  {
    id: "protein",
    name: { en: "Protein", ka: "ცილა" },
    portion: { en: "1 portion = 30 g meat or 1 egg", ka: "1 ულუფა = 30 გ ხორცი ან 1 კვერცხი" },
    color: "#6ba0ed",
    tint: "#edf3fc",
  },
  {
    id: "dairy",
    name: { en: "Dairy", ka: "რძის პროდუქტები" },
    portion: { en: "1 portion = 1 glass of milk", ka: "1 ულუფა = 1 ჭიქა რძე" },
    color: "#6ba0ed",
    tint: "#edf3fc",
  },
  {
    id: "fats",
    name: { en: "Oils & fats", ka: "ზეთი და ცხიმი" },
    portion: { en: "1 portion = 1 teaspoon", ka: "1 ულუფა = 1 ჩაის კოვზი" },
    color: "#6ba0ed",
    tint: "#edf3fc",
  },
];

export const GROUP_BY_ID = Object.fromEntries(
  FOOD_GROUPS.map((group) => [group.id, group]),
) as Record<GroupId, FoodGroup>;

export const FOODS: FoodItem[] = [
  // Vegetables
  { id: "tomato", group: "veg", name: { en: "Tomato", ka: "პომიდორი" }, portion: { en: "1 small", ka: "1 პატარა" }, amount: 80, unit: "g" },
  { id: "cucumber", group: "veg", name: { en: "Cucumber", ka: "კიტრი" }, portion: { en: "½ medium", ka: "½ საშუალო" }, amount: 80, unit: "g" },
  { id: "pepper", group: "veg", name: { en: "Bell pepper", ka: "ბულგარული წიწაკა" }, portion: { en: "½ pepper", ka: "½ წიწაკა" }, amount: 80, unit: "g" },
  { id: "carrot", group: "veg", name: { en: "Carrot", ka: "სტაფილო" }, portion: { en: "1 medium", ka: "1 საშუალო" }, amount: 80, unit: "g" },
  { id: "cabbage", group: "veg", name: { en: "Cabbage", ka: "კომბოსტო" }, portion: { en: "1 cup shredded", ka: "1 ჭიქა დაჭრილი" }, amount: 80, unit: "g" },
  { id: "spinach", group: "veg", name: { en: "Spinach (pkhali)", ka: "ისპანახი (ფხალი)" }, portion: { en: "½ cup cooked", ka: "½ ჭიქა მოხარშული" }, amount: 80, unit: "g" },
  { id: "eggplant", group: "veg", name: { en: "Eggplant", ka: "ბადრიჯანი" }, portion: { en: "½ cup cooked", ka: "½ ჭიქა მომზადებული" }, amount: 80, unit: "g" },
  { id: "greenbeans", group: "veg", name: { en: "Green beans", ka: "მწვანე ლობიო" }, portion: { en: "½ cup", ka: "½ ჭიქა" }, amount: 80, unit: "g" },
  { id: "beet", group: "veg", name: { en: "Beetroot", ka: "ჭარხალი" }, portion: { en: "½ cup", ka: "½ ჭიქა" }, amount: 80, unit: "g" },
  { id: "potato", group: "veg", name: { en: "Potato", ka: "კარტოფილი" }, portion: { en: "½ medium", ka: "½ საშუალო" }, amount: 80, unit: "g" },

  // Fruit
  { id: "apple", group: "fruit", name: { en: "Apple", ka: "ვაშლი" }, portion: { en: "1 small", ka: "1 პატარა" }, amount: 100, unit: "g" },
  { id: "pear", group: "fruit", name: { en: "Pear", ka: "მსხალი" }, portion: { en: "1 small", ka: "1 პატარა" }, amount: 100, unit: "g" },
  { id: "mandarin", group: "fruit", name: { en: "Mandarin", ka: "მანდარინი" }, portion: { en: "2 small", ka: "2 პატარა" }, amount: 120, unit: "g" },
  { id: "banana", group: "fruit", name: { en: "Banana", ka: "ბანანი" }, portion: { en: "½ large", ka: "½ დიდი" }, amount: 60, unit: "g" },
  { id: "grapes", group: "fruit", name: { en: "Grapes", ka: "ყურძენი" }, portion: { en: "15 grapes", ka: "15 მარცვალი" }, amount: 80, unit: "g" },
  { id: "berries", group: "fruit", name: { en: "Berries", ka: "კენკრა" }, portion: { en: "½ cup", ka: "½ ჭიქა" }, amount: 75, unit: "g" },
  { id: "persimmon", group: "fruit", name: { en: "Persimmon", ka: "ხურმა" }, portion: { en: "1 small", ka: "1 პატარა" }, amount: 100, unit: "g" },
  { id: "pomegranate", group: "fruit", name: { en: "Pomegranate", ka: "ბროწეული" }, portion: { en: "½ cup seeds", ka: "½ ჭიქა მარცვალი" }, amount: 80, unit: "g" },
  { id: "driedfruit", group: "fruit", name: { en: "Dried fruit", ka: "ჩირი" }, portion: { en: "2 tablespoons", ka: "2 სუფრის კოვზი" }, amount: 20, unit: "g" },

  // Grains (amounts to buy are dry weight)
  { id: "wholebread", group: "grains", name: { en: "Whole-grain bread", ka: "მთლიანმარცვლოვანი პური" }, portion: { en: "1 slice", ka: "1 ნაჭერი" }, amount: 30, unit: "g" },
  { id: "shoti", group: "grains", name: { en: "Shoti / tonis puri", ka: "შოთი / თონის პური" }, portion: { en: "1 piece (30 g)", ka: "1 ნაჭერი (30 გ)" }, amount: 30, unit: "g" },
  { id: "buckwheat", group: "grains", name: { en: "Buckwheat", ka: "წიწიბურა" }, portion: { en: "½ cup cooked", ka: "½ ჭიქა მოხარშული" }, amount: 30, unit: "g" },
  { id: "oats", group: "grains", name: { en: "Oatmeal", ka: "შვრიის ფაფა" }, portion: { en: "½ cup cooked", ka: "½ ჭიქა მოხარშული" }, amount: 30, unit: "g" },
  { id: "rice", group: "grains", name: { en: "Rice", ka: "ბრინჯი" }, portion: { en: "½ cup cooked", ka: "½ ჭიქა მოხარშული" }, amount: 30, unit: "g" },
  { id: "pasta", group: "grains", name: { en: "Pasta", ka: "მაკარონი" }, portion: { en: "½ cup cooked", ka: "½ ჭიქა მოხარშული" }, amount: 30, unit: "g" },
  { id: "mchadi", group: "grains", name: { en: "Mchadi (cornbread)", ka: "მჭადი" }, portion: { en: "1 small piece", ka: "1 პატარა ნაჭერი" }, amount: 40, unit: "g" },
  { id: "lavash", group: "grains", name: { en: "Lavash", ka: "ლავაში" }, portion: { en: "½ sheet", ka: "½ ფურცელი" }, amount: 30, unit: "g" },

  // Protein (meat and fish amounts are raw weight to buy)
  { id: "chicken", group: "protein", name: { en: "Chicken breast", ka: "ქათმის მკერდი" }, portion: { en: "30 g cooked", ka: "30 გ მომზადებული" }, amount: 40, unit: "g" },
  { id: "beef", group: "protein", name: { en: "Lean beef", ka: "უცხიმო საქონლის ხორცი" }, portion: { en: "30 g cooked", ka: "30 გ მომზადებული" }, amount: 40, unit: "g" },
  { id: "fish", group: "protein", name: { en: "Fish", ka: "თევზი" }, portion: { en: "30 g cooked", ka: "30 გ მომზადებული" }, amount: 40, unit: "g" },
  { id: "egg", group: "protein", name: { en: "Egg", ka: "კვერცხი" }, portion: { en: "1 egg", ka: "1 კვერცხი" }, amount: 1, unit: "pcs" },
  { id: "lobio", group: "protein", name: { en: "Beans (lobio)", ka: "ლობიო" }, portion: { en: "¼ cup cooked", ka: "¼ ჭიქა მოხარშული" }, amount: 15, unit: "g" },
  { id: "lentils", group: "protein", name: { en: "Lentils", ka: "ოსპი" }, portion: { en: "¼ cup cooked", ka: "¼ ჭიქა მოხარშული" }, amount: 15, unit: "g" },
  { id: "walnuts", group: "protein", name: { en: "Walnuts", ka: "ნიგოზი" }, portion: { en: "7 halves", ka: "7 ნახევარი" }, amount: 15, unit: "g" },
  { id: "turkey", group: "protein", name: { en: "Turkey", ka: "ინდაური" }, portion: { en: "30 g cooked", ka: "30 გ მომზადებული" }, amount: 40, unit: "g" },

  // Dairy
  { id: "milk", group: "dairy", name: { en: "Milk", ka: "რძე" }, portion: { en: "1 glass (250 ml)", ka: "1 ჭიქა (250 მლ)" }, amount: 250, unit: "ml" },
  { id: "matsoni", group: "dairy", name: { en: "Matsoni / yogurt", ka: "მაწონი / იოგურტი" }, portion: { en: "1 cup", ka: "1 ჭიქა" }, amount: 220, unit: "g" },
  { id: "kefir", group: "dairy", name: { en: "Kefir", ka: "კეფირი" }, portion: { en: "1 glass (250 ml)", ka: "1 ჭიქა (250 მლ)" }, amount: 250, unit: "ml" },
  { id: "imeruli", group: "dairy", name: { en: "Imeruli cheese", ka: "იმერული ყველი" }, portion: { en: "60 g", ka: "60 გ" }, amount: 60, unit: "g" },
  { id: "sulguni", group: "dairy", name: { en: "Sulguni", ka: "სულგუნი" }, portion: { en: "45 g", ka: "45 გ" }, amount: 45, unit: "g" },

  // Oils & fats
  { id: "sunflower", group: "fats", name: { en: "Sunflower oil", ka: "მზესუმზირის ზეთი" }, portion: { en: "1 teaspoon", ka: "1 ჩაის კოვზი" }, amount: 5, unit: "ml" },
  { id: "olive", group: "fats", name: { en: "Olive oil", ka: "ზეითუნის ზეთი" }, portion: { en: "1 teaspoon", ka: "1 ჩაის კოვზი" }, amount: 5, unit: "ml" },
  { id: "butter", group: "fats", name: { en: "Butter", ka: "კარაქი" }, portion: { en: "1 teaspoon", ka: "1 ჩაის კოვზი" }, amount: 5, unit: "g" },
  { id: "avocado", group: "fats", name: { en: "Avocado", ka: "ავოკადო" }, portion: { en: "2 tablespoons", ka: "2 სუფრის კოვზი" }, amount: 30, unit: "g" },
];

export const FOOD_BY_ID = Object.fromEntries(FOODS.map((food) => [food.id, food])) as Record<
  string,
  FoodItem
>;

// kcal level -> [veg cups, fruit cups, grain oz, protein oz, dairy cups, oil g]
const USDA_PATTERNS: Record<number, [number, number, number, number, number, number]> = {
  1200: [1.5, 1, 4, 3, 2.5, 17],
  1400: [1.5, 1.5, 5, 4, 2.5, 17],
  1600: [2, 1.5, 5, 5, 3, 22],
  1800: [2.5, 1.5, 6, 5, 3, 24],
  2000: [2.5, 2, 6, 5.5, 3, 27],
  2200: [3, 2, 7, 6, 3, 29],
  2400: [3, 2, 8, 6.5, 3, 31],
  2600: [3.5, 2, 9, 6.5, 3, 34],
  2800: [3.5, 2.5, 10, 7, 3, 36],
  3000: [4, 2.5, 10, 7, 3, 44],
  3200: [4, 2.5, 10, 7, 3, 51],
};

export const PATTERN_LEVELS = Object.keys(USDA_PATTERNS).map(Number);

export function portionsForLevel(level: number): Record<GroupId, number> {
  const [veg, fruit, grains, protein, dairy, oil] = USDA_PATTERNS[level];
  return {
    veg: veg * 2,
    fruit: fruit * 2,
    grains,
    protein,
    dairy,
    fats: Math.round(oil / 5),
  };
}

export const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type MealId = (typeof MEALS)[number];

export const MEAL_NAMES: Record<MealId, Text> = {
  breakfast: { en: "Breakfast", ka: "საუზმე" },
  lunch: { en: "Lunch", ka: "სადილი" },
  dinner: { en: "Dinner", ka: "ვახშამი" },
  snack: { en: "Snack", ka: "წახემსება" },
};

export const DAY_NAMES: Text[] = [
  { en: "Mon", ka: "ორშ" },
  { en: "Tue", ka: "სამ" },
  { en: "Wed", ka: "ოთხ" },
  { en: "Thu", ka: "ხუთ" },
  { en: "Fri", ka: "პარ" },
  { en: "Sat", ka: "შაბ" },
  { en: "Sun", ka: "კვ" },
];
