import type { Category, Meal } from "@/components/rekaofela-model";

const beverageCategories = new Set([
  "hot beverages", "cold beverages", "hot & cold beverages", "beverages", "drinks",
  "milkshakes", "gourmet shakes", "cocktails", "beers", "ciders", "sunsets", "wines",
  "sparkling wines", "gin", "vodka", "rum", "whiskey", "cognac", "brandy",
  "tequila & premium tequila", "shooters", "liquors & shooters", "bottles",
]);

// Stable meal IDs preserve the owner's original prompt selection across admin edits.
const originalPhotoMealIds = new Set([
  "29020c01-22fb-4825-b5e0-f430c5a5eaca", // Mala Mogodu
  "7d3d30d7-e432-49c9-836d-a9a4a7f34ff1", // Oxtail
  "28d897f2-0f84-430c-9650-7ff41df45364", // Nachos
  "a704b796-1c10-4137-a3f2-ebd1fb005f0e", // Panco Crumbed Wings
  "35bb08ab-b3bc-436a-9c38-1f31c3915d39", // Platter For 2
  "9d7a9d29-6864-4871-8e47-e830e91a6c7c", // Pork Chops
  "bb51b14a-2394-4d5e-b948-7fb140824a86", // Chicken Burger
  "c99e3f26-6085-4509-9004-36291f9e0e0c", // Rekaofela Platter
  "b0bbe672-bb75-4b0b-abb4-4d61c7de3755", // Beef T-Bone
  "140d926c-2e88-4b57-8248-79c04eac1d9c", // Hardbody Chicken
]);

const newlyUploadedMealIds = new Set([
  "1e942376-2bc3-49e0-84d6-6d0a4aecd2ab", // Cast-iron Potjie Stew with White Rice
  "86267cab-5b75-454d-9542-53b0149155ce", // Chicken Livers
  "341dc770-41a9-44c3-b558-0fdbd33c6250", // Platter For 1
  "35bb08ab-b3bc-436a-9c38-1f31c3915d39", // Platter For 2
]);

export function selectCategoryMeals(meals: Meal[], categories: Category[], categoryId: string) {
  if (categoryId !== "all") return meals.filter((meal) => meal.category_id === categoryId);
  const beverageIds = new Set(categories
    .filter((category) => beverageCategories.has(category.name.trim().toLocaleLowerCase()))
    .map((category) => category.id));
  const foods = meals.filter((meal) => !beverageIds.has(meal.category_id));
  const featuredIds = new Set(selectFeaturedMeals(foods).map((meal) => meal.id));
  const priorityIds = new Set([...featuredIds, ...newlyUploadedMealIds]);
  return [
    ...foods.filter((meal) => priorityIds.has(meal.id)),
    ...foods.filter((meal) => !priorityIds.has(meal.id)),
  ];
}

export function selectFeaturedMeals(meals: Meal[]) {
  return meals.filter((meal) => originalPhotoMealIds.has(meal.id) && meal.is_available && !!meal.image_url);
}

export function searchAdminMeals(meals: Meal[], categories: Category[], search: string) {
  const query = search.trim().toLocaleLowerCase();
  if (!query) return meals;
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  return meals.filter((meal) => [meal.name, meal.description, categoryNames.get(meal.category_id) ?? ""]
    .some((value) => value.toLocaleLowerCase().includes(query)));
}