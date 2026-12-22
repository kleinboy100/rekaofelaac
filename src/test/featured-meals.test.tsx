import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeaturedMeals } from "@/components/rekaofela-featured-meals";
import type { Meal } from "@/components/rekaofela-model";

const meal = (id: string, image: string | null, available = true): Meal => ({
  id: id === "Steak" ? "b0bbe672-bb75-4b0b-abb4-4d61c7de3755" : id === "Burger" ? "bb51b14a-2394-4d5e-b948-7fb140824a86" : id,
  name: id, description: `${id} description`, category_id: "mains", price: 100,
  image_path: image, ...(image ? { image_url: image } : {}), is_available: available,
  is_featured: false, display_order: 0, created_at: "", updated_at: "",
});

describe("Photographed meal slideshow", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

  it("cycles only original available prompt meals with photos and adds the displayed meal", () => {
    const onAdd = vi.fn();
    const photographed = meal("Steak", "/steak.jpg");
    render(<FeaturedMeals meals={[meal("No photo", null), photographed, meal("Unavailable", "/gone.jpg", false), meal("Admin meal", "/admin.jpg"), meal("Burger", "/burger.jpg")]} onAdd={onAdd} />);
    expect(screen.getByRole("heading", { name: "Steak" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(onAdd).toHaveBeenCalledWith(photographed);
    act(() => { vi.advanceTimersByTime(6000); });
    expect(screen.getByRole("heading", { name: "Burger" })).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(6000); });
    expect(screen.getByRole("heading", { name: "Steak" })).toBeInTheDocument();
  });

  it("pauses on manual navigation and resumes only when requested", () => {
    render(<FeaturedMeals meals={[meal("Steak", "/steak.jpg"), meal("Burger", "/burger.jpg")]} onAdd={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Next meal" }));
    act(() => { vi.advanceTimersByTime(12000); });
    expect(screen.getByRole("heading", { name: "Burger" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Play slideshow" }));
    act(() => { vi.advanceTimersByTime(6000); });
    expect(screen.getByRole("heading", { name: "Steak" })).toBeInTheDocument();
  });

  it("does not start automatically when reduced motion is preferred", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true, media: "", onchange: null, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() });
    render(<FeaturedMeals meals={[meal("Steak", "/steak.jpg"), meal("Burger", "/burger.jpg")]} onAdd={vi.fn()} />);
    act(() => { vi.advanceTimersByTime(12000); });
    expect(screen.getByRole("heading", { name: "Steak" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Play slideshow" })).toBeInTheDocument();
  });
});