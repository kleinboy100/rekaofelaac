CREATE INDEX IF NOT EXISTS menu_items_image_path_idx ON public.menu_items (image_path) WHERE image_path IS NOT NULL;

CREATE POLICY "Visitors read pictures of meals on the menu"
ON storage.objects FOR SELECT TO anon
USING (
  bucket_id = 'rekaofela-menu'
  AND EXISTS (
    SELECT 1
    FROM public.menu_items m
    JOIN public.menu_categories c ON c.id = m.category_id
    WHERE m.image_path = storage.objects.name
      AND m.is_available
      AND c.is_active
  )
);