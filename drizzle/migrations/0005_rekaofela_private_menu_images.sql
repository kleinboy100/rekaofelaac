DROP POLICY IF EXISTS "Visitors can read restaurant menu pictures" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can read menu images" ON storage.objects;
CREATE POLICY "Admins read menu images" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'rekaofela-menu' AND (SELECT public.has_role((SELECT auth.uid()), 'admin')));