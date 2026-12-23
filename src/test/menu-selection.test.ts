import { describe, expect, it } from "vitest";
import { searchAdminMeals, selectCategoryMeals, selectFeaturedMeals } from "@/components/rekaofela-menu-selection";
import type { Category, Meal } from "@/components/rekaofela-model";

const category = (name: string): Category => ({
  id: name, name, is_active: true, display_order: 0, created_at: "", updated_at: "",
});
const meal = (id: string, categoryId: string, image = true, available = true): Meal => ({
  id, name: id, description: "", category_id: categoryId, price: 100,
  image_path: null, ...(image ? { image_url: "/photo.jpg" } : {}), is_available: available,
  is_featured: false, display_order: 0, created_at: "", updated_at: "",
});

describe("Home menu selection", () => {
  it("excludes every current beverage category from All menu while keeping food", () => {
    const drinks = ["Cold Beverages", "Milkshakes", "Gourmet Shakes", "Cocktails", "Beers", "Ciders", "Sunsets", "Wines", "Sparkling Wines", "Gin", "Vodka", "Rum", "Whiskey", "Cognac", "Brandy", "Tequila & Premium Tequila", "Shooters", "Liquors & Shooters", "Bottles"];
    const foods = ["Mains", "Desserts", "Sides", "Add A Sauce", "New food category"];
    const names = [...foods, ...drinks];
    expect(selectCategoryMeals(names.map((name) => meal(name, name)), names.map(category), "all").map((item) => item.name)).toEqual(foods);
  });

  it("keeps beverages available when their specific category is selected", () => {
    const beer = meal("Amstel Lager", "Beers");
    expect(selectCategoryMeals([meal("Steak", "Mains"), beer], [category("Mains"), category("Beers")], "Beers")).toEqual([beer]);
  });

  it("lists slideshow and newly uploaded meals first without promoting other admin photos", () => {
    const ordinary = meal("other-admin-photo", "Mains");
    const livers = meal("86267cab-5b75-454d-9542-53b0149155ce", "Mains");
    const oxtail = meal("7d3d30d7-e432-49c9-836d-a9a4a7f34ff1", "Mains");
    const platterOne = meal("341dc770-41a9-44c3-b558-0fdbd33c6250", "Mains");
    const platterTwo = meal("35bb08ab-b3bc-436a-9c38-1f31c3915d39", "Mains");
    const withoutPhoto = meal("29020c01-22fb-4825-b5e0-f430c5a5eaca", "Mains", false);
    const input = [ordinary, livers, withoutPhoto, oxtail, platterOne, platterTwo];
    expect(selectCategoryMeals(input, [category("Mains")], "all"))
      .toEqual([livers, oxtail, platterOne, platterTwo, ordinary, withoutPhoto]);
    expect(selectCategoryMeals(input, [category("Mains")], "Mains")).toEqual(input);
    expect(input).toEqual([ordinary, livers, withoutPhoto, oxtail, platterOne, platterTwo]);
    expect(selectFeaturedMeals(input)).toEqual([oxtail, platterTwo]);
  });

  it("restricts the slideshow to all ten original meal IDs, even after renaming", () => {
    const ids = ["29020c01-22fb-4825-b5e0-f430c5a5eaca", "7d3d30d7-e432-49c9-836d-a9a4a7f34ff1", "28d897f2-0f84-430c-9650-7ff41df45364", "a704b796-1c10-4137-a3f2-ebd1fb005f0e", "35bb08ab-b3bc-436a-9c38-1f31c3915d39", "9d7a9d29-6864-4871-8e47-e830e91a6c7c", "bb51b14a-2394-4d5e-b948-7fb140824a86", "c99e3f26-6085-4509-9004-36291f9e0e0c", "b0bbe672-bb75-4b0b-abb4-4d61c7de3755", "140d926c-2e88-4b57-8248-79c04eac1d9c"];
    const originals = ids.map((id) => ({ ...meal(id, "Mains"), name: "Renamed meal" }));
    expect(selectFeaturedMeals([...originals, meal("admin-added", "Mains")])).toEqual(originals);
  });

  it("prioritizes the Potjie replacement in All menu but keeps it out of the original slideshow", () => {
    const potjie = { ...meal("1e942376-2bc3-49e0-84d6-6d0a4aecd2ab", "Mains"), name: "Cast-iron Potjie Stew with White Rice" };
    const ordinary = meal("other-food", "Mains");
    expect(selectCategoryMeals([ordinary, potjie], [category("Mains")], "all")).toEqual([potjie, ordinary]);
    expect(selectFeaturedMeals([potjie])).toEqual([]);
  });

  it("omits original meals without photos or no longer available", () => {
    expect(selectFeaturedMeals([meal("29020c01-22fb-4825-b5e0-f430c5a5eaca", "Mains", false), meal("7d3d30d7-e432-49c9-836d-a9a4a7f34ff1", "Mains", true, false)])).toEqual([]);
  });
});

describe("Admin meal search", () => {
  const categories = [category("Traditional Food"), category("Grills")];
  const meals = [
    { ...meal("potjie", "Traditional Food"), name: "Potjie Stew", description: "Beef cubes served with white rice" },
    { ...meal("chicken", "Grills", false, false), name: "Chicken Wings", description: "Smoky barbecue sauce" },
  ];

  it("matches meal names without case sensitivity and ignores surrounding spaces", () => {
    expect(searchAdminMeals(meals, categories, "  POTJIE  ")).toEqual([meals[0]]);
  });
  it("matches category names", () => {
    expect(searchAdminMeals(meals, categories, "traditional")).toEqual([meals[0]]);
  });
  it("matches descriptions", () => {
    expect(searchAdminMeals(meals, categories, "WHITE RICE")).toEqual([meals[0]]);
  });
  it("includes unavailable meals for editing", () => {
    expect(searchAdminMeals(meals, categories, "wings")).toEqual([meals[1]]);
  });
  it("returns no matches for unknown text and restores all meals when cleared", () => {
    expect(searchAdminMeals(meals, categories, "no such meal")).toEqual([]);
    expect(searchAdminMeals(meals, categories, "  ")).toEqual(meals);
  });
});
