import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Leaf, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { money, type Meal } from "@/components/rekaofela-model";
import { selectFeaturedMeals } from "@/components/rekaofela-menu-selection";

export function FeaturedMeals({ meals, onAdd }: { meals: Meal[]; onAdd: (meal: Meal) => void }) {
  const slides = selectFeaturedMeals(meals);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPlaying(!preference.matches);
    const onChange = () => { if (preference.matches) setPlaying(false); };
    preference.addEventListener("change", onChange);
    return () => preference.removeEventListener("change", onChange);
  }, []);
  useEffect(() => {
    if (!playing || slides.length < 2) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % slides.length), 6000);
    return () => window.clearInterval(timer);
  }, [playing, slides.length]);
  const meal = slides[index % slides.length];
  if (!meal) return null;
  const move = (direction: number) => {
    setPlaying(false);
    setIndex((current) => (current + direction + slides.length) % slides.length);
  };
  return <section className="featured-card featured-slideshow" aria-label="Meals from our menu" aria-roledescription="carousel">
    <img className="featured-meal-photo" src={meal.image_url} alt={meal.name} width="640" height="480" fetchPriority="high" />
    <div className="featured-content">
      <span className="featured-label"><Leaf size={13} /> FROM OUR MENU</span>
      <div aria-live={playing ? "off" : "polite"}>
        <h2>{meal.name}</h2>
        {meal.description && <p className="featured-description">{meal.description}</p>}
      </div>
      <div className="featured-bottom"><strong>{money(meal.price)}</strong><Button className="featured-action" onClick={() => onAdd(meal)}>Add to cart <ArrowRight size={15} /></Button></div>
      {slides.length > 1 && <div className="featured-slide-controls">
        <Button variant="ghost" size="icon" aria-label="Previous meal" onClick={() => move(-1)}><ChevronLeft size={18} /></Button>
        <span>{index % slides.length + 1} / {slides.length}</span>
        <Button variant="ghost" size="icon" aria-label="Next meal" onClick={() => move(1)}><ChevronRight size={18} /></Button>
        <Button variant="ghost" size="sm" onClick={() => setPlaying((current) => !current)}>{playing ? <Pause size={14} /> : <Play size={14} />}{playing ? "Pause slideshow" : "Play slideshow"}</Button>
      </div>}
    </div>
  </section>;
}