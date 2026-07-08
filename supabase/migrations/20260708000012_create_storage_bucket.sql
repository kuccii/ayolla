INSERT INTO storage.buckets (id, name, public)
VALUES ('company_files', 'company-files', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated users can upload files"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'company-files' AND auth.role() = 'authenticated');

CREATE POLICY "Anyone can view company files"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'company-files');

CREATE POLICY "Authenticated users can delete their files"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'company-files' AND auth.role() = 'authenticated');
