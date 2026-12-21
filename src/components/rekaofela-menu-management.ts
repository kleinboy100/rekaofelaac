import { useState, type ChangeEvent, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Category, Meal, MealDraft, Person } from "@/components/rekaofela-model";

type MenuManagementOptions = {
  person: Person | null;
  categories: Category[];
  setError: (message: string) => void;
  setNotice: (message: string) => void;
  refreshAfterOperation: () => Promise<void>;
};

export function useRekaofelaMenuManagement({ person, categories, setError, setNotice, refreshAfterOperation }: MenuManagementOptions) {
  const [mealDraft, setMealDraft] = useState<MealDraft>({ name: "", description: "", price: "", category_id: "" });
  const [editingMeal, setEditingMeal] = useState<string | null>(null);
  const [categoryDraft, setCategoryDraft] = useState("");

  const beginOperation = () => {
    setError("");
    setNotice("");
  };

  async function addMenuItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!person || person.role !== "admin") return;
    const price = Number(mealDraft.price);
    if (!mealDraft.category_id || !mealDraft.name.trim() || !Number.isFinite(price) || price < 0 || price > 100000) {
      setError("Choose a category, enter a meal name, and enter a valid price.");
      return;
    }
    beginOperation();
    const { error } = await supabase.from("menu_items").insert({
      category_id: mealDraft.category_id,
      name: mealDraft.name.trim(),
      description: mealDraft.description.trim(),
      price: Math.round(price * 100) / 100,
    });
    if (error) setError(error.message);
    else {
      setMealDraft({ name: "", description: "", price: "", category_id: categories[0]?.id ?? "" });
      setNotice("Meal added to the menu.");
      await refreshAfterOperation();
    }
  }

  async function saveMenuItem(meal: Meal) {
    if (!person || person.role !== "admin") return;
    const price = Number(mealDraft.price);
    if (!mealDraft.category_id || !mealDraft.name.trim() || !Number.isFinite(price) || price < 0 || price > 100000) {
      setError("Choose a category, enter a meal name, and enter a valid price.");
      return;
    }
    beginOperation();
    const { error } = await supabase.from("menu_items").update({
      name: mealDraft.name.trim(),
      description: mealDraft.description.trim(),
      price: Math.round(price * 100) / 100,
      category_id: mealDraft.category_id,
    }).eq("id", meal.id);
    if (error) setError(error.message);
    else {
      setEditingMeal(null);
      setNotice("Meal changes saved.");
      await refreshAfterOperation();
    }
  }

  async function uploadMealPicture(meal: Meal, event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || !person || person.role !== "admin") return;
    if (!( ["image/jpeg", "image/png", "image/webp"].includes(file.type)) || file.size > 5 * 1024 * 1024) {
      setError("Choose a JPG, PNG, or WebP image smaller than 5 MB.");
      return;
    }
    beginOperation();
    const safeExtension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const nextPath = `${meal.id}/${crypto.randomUUID()}.${safeExtension}`;
    const { error: uploadError } = await supabase.storage.from("rekaofela-menu").upload(nextPath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type,
    });
    if (uploadError) {
      setError(uploadError.message);
      return;
    }
    const { error: updateError } = await supabase.from("menu_items").update({ image_path: nextPath }).eq("id", meal.id);
    if (updateError) {
      setError(updateError.message);
      await supabase.storage.from("rekaofela-menu").remove([nextPath]);
      return;
    }
    if (meal.image_path) await supabase.storage.from("rekaofela-menu").remove([meal.image_path]);
    setNotice("Meal picture updated.");
    await refreshAfterOperation();
  }

  async function removeMenuItem(meal: Meal) {
    if (!person || person.role !== "admin" || !window.confirm(`Remove ${meal.name} from the menu?`)) return;
    beginOperation();
    const { error } = await supabase.from("menu_items").delete().eq("id", meal.id);
    if (error) setError(error.message);
    else {
      if (meal.image_path) await supabase.storage.from("rekaofela-menu").remove([meal.image_path]);
      setNotice("Meal removed from the menu.");
      await refreshAfterOperation();
    }
  }

  async function removeMealPicture(meal: Meal) {
    if (!person || person.role !== "admin" || !meal.image_path || !window.confirm(`Remove the picture for ${meal.name}?`)) return;
    beginOperation();
    const { error } = await supabase.from("menu_items").update({ image_path: null }).eq("id", meal.id);
    if (error) {
      setError(error.message);
      return;
    }
    const { error: storageError } = await supabase.storage.from("rekaofela-menu").remove([meal.image_path]);
    if (storageError) setError("The picture was removed from the menu, but its stored file could not be deleted.");
    else setNotice("Meal picture removed.");
    await refreshAfterOperation();
  }

  async function addCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!person || person.role !== "admin" || categoryDraft.trim().length < 2 || categoryDraft.length > 80) {
      setError("Category names must contain 2 to 80 characters.");
      return;
    }
    beginOperation();
    const { error } = await supabase.from("menu_categories").insert({
      name: categoryDraft.trim(),
      display_order: categories.length + 1,
    });
    if (error) setError(error.message);
    else {
      setCategoryDraft("");
      setNotice("Category added.");
      await refreshAfterOperation();
    }
  }

  async function removeCategory(category: Category) {
    if (!person || person.role !== "admin" || !window.confirm(`Remove ${category.name} and its meals from the menu?`)) return;
    beginOperation();
    const { error } = await supabase.from("menu_categories").delete().eq("id", category.id);
    if (error) setError(error.message);
    else {
      setNotice("Category removed.");
      await refreshAfterOperation();
    }
  }

  async function editCategoryName(category: Category) {
    const name = window.prompt("Edit category name", category.name)?.trim();
    if (!name || name === category.name || !person || person.role !== "admin") return;
    if (name.length > 80) {
      setError("Category names must be 80 characters or fewer.");
      return;
    }
    beginOperation();
    const { error } = await supabase.from("menu_categories").update({ name }).eq("id", category.id);
    if (error) setError(error.message);
    else {
      setNotice("Category name updated.");
      await refreshAfterOperation();
    }
  }

  return {
    mealDraft,
    setMealDraft,
    editingMeal,
    setEditingMeal,
    categoryDraft,
    setCategoryDraft,
    addMenuItem,
    saveMenuItem,
    uploadMealPicture,
    removeMenuItem,
    removeMealPicture,
    addCategory,
    removeCategory,
    editCategoryName,
  };
}