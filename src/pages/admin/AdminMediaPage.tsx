import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Trash2, Upload } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useAdminAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../lib/utils';
import { Artwork } from '../../components/ui/Artwork';
import { Badge, Button, CMS_INPUT_CLASS, CMS_PANEL_CLASS, IconButton } from '../../components/ui/Primitives';
import { ConfirmationDialog, EmptyState, LoadingSkeleton } from '../../components/ui/States';

export function AdminMediaPage() {
  usePageMeta('Admin — Media Library');
  const { token } = useAdminAuth();
  const qc = useQueryClient();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<'poster' | 'backdrop' | 'portrait' | 'banner' | 'logo' | 'still' | 'other'>('poster');
  const [altText, setAltText] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [base64Data, setBase64Data] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-media'],
    queryFn: () => adminApi.getMedia(token!),
    enabled: Boolean(token),
  });

  const uploadMut = useMutation({
    mutationFn: () =>
      adminApi.uploadMedia(token!, {
        title,
        category,
        alt_text: altText || title,
        file_url: base64Data ? undefined : fileUrl.trim(),
        base64Data: base64Data || undefined,
      }),
    onSuccess: () => {
      setTitle('');
      setAltText('');
      setFileUrl('');
      setBase64Data(null);
      setErrorMsg(null);
      qc.invalidateQueries({ queryKey: ['admin-media'] });
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminApi.deleteMedia(token!, id),
    onSuccess: () => {
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ['admin-media'] });
    },
  });

  const handleFileChange = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBase64Data(reader.result);
        if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-white/10 pb-5">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">Media Library</h1>
        <p className="text-sm text-[#A1A1AA] mt-1">
          Upload PNG, JPEG, or WebP artwork locally or register external image URLs for posters, banners, and character portraits.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          uploadMut.mutate();
        }}
        className={`${CMS_PANEL_CLASS} p-5 sm:p-6 space-y-4`}
      >
        <h2 className="text-base font-semibold text-white">Add Media Asset</h2>
        {errorMsg && (
          <div className="rounded-xl bg-[#E62429]/12 ring-1 ring-inset ring-[#E62429]/40 px-3.5 py-2 text-xs text-white">
            {errorMsg}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <input
            type="text"
            required
            placeholder="Asset Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={CMS_INPUT_CLASS}
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as any)}
            className={CMS_INPUT_CLASS}
          >
            <option value="poster">Poster</option>
            <option value="backdrop">Backdrop</option>
            <option value="portrait">Character Portrait</option>
            <option value="banner">Collection Banner</option>
            <option value="still">Episode Still</option>
            <option value="logo">Logo</option>
            <option value="other">Other</option>
          </select>
          <input
            type="text"
            placeholder="Alt Text (accessibility)"
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            className={CMS_INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-center">
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
            className="text-xs text-[#A1A1AA] file:mr-3 file:h-9 file:px-3.5 file:rounded-xl file:border-0 file:bg-[#181A20] file:ring-1 file:ring-inset file:ring-white/10 file:text-white file:font-medium hover:file:bg-[#1C1E25] file:cursor-pointer"
          />
          <input
            type="text"
            placeholder="Or paste safe https:// image URL"
            value={fileUrl}
            onChange={(e) => {
              setFileUrl(e.target.value);
              setBase64Data(null);
            }}
            className={CMS_INPUT_CLASS}
          />
        </div>

        <div className="flex justify-end">
          <Button type="submit" variant="accent" disabled={uploadMut.isPending}>
            <Upload className="w-4 h-4" />
            {uploadMut.isPending ? 'Uploading...' : 'Save Asset'}
          </Button>
        </div>
      </form>

      {isLoading ? (
        <LoadingSkeleton count={8} variant="landscape" />
      ) : !(data?.items || []).length ? (
        <EmptyState
          title="No Media Assets Yet"
          description="Upload custom artwork above or import posters and backdrops directly via the TMDB Importer."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {data.items.map((asset: any) => (
            <div key={asset.id} className="group flex flex-col gap-2.5">
              <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-[#1C1E25] ring-1 ring-inset ring-white/10 transition-all duration-300 group-hover:scale-[1.02] group-hover:ring-white/25 group-hover:shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
                <Artwork src={asset.file_url} alt={asset.alt_text || asset.title} title={asset.title} variant="banner" />
              </div>
              <div className="px-0.5 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{asset.title}</p>
                  <div className="mt-1">
                    <Badge tone="neutral" className="capitalize">{asset.category}</Badge>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard?.writeText(asset.file_url);
                      setCopiedId(asset.id);
                      setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="h-8 px-2.5"
                  >
                    {copiedId === asset.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy
                      </>
                    )}
                  </Button>
                  <IconButton
                    onClick={() => setDeleteTarget(asset)}
                    aria-label={`Delete ${asset.title}`}
                    className="w-8 h-8 hover:text-[#FF6B6F]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </IconButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Delete Media Asset"
        description={`Remove "${deleteTarget?.title || ''}" from the media library? Any record currently referencing this URL may lose its artwork.`}
        confirmLabel="Delete Asset"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMut.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}
