import React, { useState, useRef } from 'react';
import {
  PlusCircle,
  Image as ImageIcon,
  Link as LinkIcon,
  Upload,
  X,
  Loader2,
  CheckCircle,
  AlertCircle,
  Send,
  Trash2,
  Edit3,
  Check,
  Flame,
} from 'lucide-react';
import { Post } from '../types';

const QUICK_EMOJIS = [
  '🚨',
  '🗣️',
  '🎙️',
  '⚽',
  '🎯',
  '🟨',
  '🟥',
  '🏆',
  '😭',
  '🤡',
  '🤝',
  '✍️',
  '🫡',
  '📌',
  '💰',
  '💸',
  '🤣',
];

interface Q2PanelProps {
  q2Posts: Post[];
  onPostCreated: (newPost: Post) => void;
  onPostUpdated: (updatedPost: Post) => void;
  onPostDeleted: (id: number) => void;
}

export const Q2Panel: React.FC<Q2PanelProps> = ({
  q2Posts,
  onPostCreated,
  onPostUpdated,
  onPostDeleted,
}) => {
  const [caption, setCaption] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [imageInputMode, setImageInputMode] = useState<'upload' | 'url'>('upload');

  const [isSaving, setIsSaving] = useState(false);
  const [publishingId, setPublishingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleInsertEmoji = (emoji: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setCaption((prev) => prev + emoji);
      return;
    }
    const start = textarea.selectionStart ?? caption.length;
    const end = textarea.selectionEnd ?? caption.length;
    const updated = caption.substring(0, start) + emoji + caption.substring(end);
    setCaption(updated);
    setTimeout(() => {
      textarea.focus();
      const nextPos = start + emoji.length;
      textarea.setSelectionRange(nextPos, nextPos);
    }, 0);
  };

  const compressImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const rawData = event.target?.result as string;
        const img = new Image();
        img.onload = () => {
          const maxDim = 1600;
          let width = img.width;
          let height = img.height;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawData);
            return;
          }

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.88));
        };
        img.onerror = () => resolve(rawData);
        img.src = rawData;
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 25 * 1024 * 1024) {
      setErrorMessage('Thlalak hi 25MB aia lian a ni tur a ni lo.');
      return;
    }

    try {
      const base64 = await compressImage(file);
      setPhotoUrl(base64);
      setPhotoPreview(base64);
      setErrorMessage(null);
    } catch {
      setErrorMessage('Thlalak chhiar theih a ni lo.');
    }
  };

  const handleClearImage = () => {
    setPhotoUrl('');
    setPhotoPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAddToQ2 = async () => {
    if (!caption.trim()) {
      setErrorMessage('Q2-a dah tur text hi chhut luh ngei ngei tur a ni.');
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mizo_translation: caption.trim(),
          original_text: caption.trim(),
          primary_image_url: photoUrl || null,
          author_name: 'Q2 Quad Post',
          facebook_status: 'q2',
          publish_now: false,
        }),
      });

      const data = (await res.json()) as any;
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Q2-a dah a hlawhchham');
      }

      onPostCreated(data.post);
      setCaption('');
      handleClearImage();
      setStatusMessage('✅ Q2-ah dah fel a ni e! I duh hun hunah QUAD Post Now hmangin i post thei ang.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Q2-a dah laiin buaina a awm');
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuadPublish = async (post: Post) => {
    setPublishingId(post.id);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch('/api/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: post.id,
          publish_main_fb: true,
          publish_twitter: true,
        }),
      });

      const data = (await res.json()) as any;
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'QUAD post a hlawhchham');
      }

      onPostUpdated({
        ...post,
        facebook_status: 'published',
        facebook_post_id: data.postId,
      });
      setStatusMessage(data.message || '🔥 Q2: Inkhel Xtra FB, Inkhel FB, WhatsApp, Telegram, leh X (Twitter)-ah a in-post fel thlap e!');
    } catch (err: any) {
      setErrorMessage(err.message || 'QUAD post laiin buaina a awm');
    } finally {
      setPublishingId(null);
    }
  };

  const handleDeleteQ2 = async (id: number) => {
    setDeletingId(id);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/posts?id=${id}`, { method: 'DELETE' });
      const data = (await res.json()) as any;
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Delete a hlawhchham');
      }
      onPostDeleted(id);
    } catch (err: any) {
      setErrorMessage(err.message || 'Delete laiin buaina a awm');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaveEdit = async (post: Post) => {
    if (!editingText.trim()) return;
    setIsSavingEdit(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/posts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: post.id,
          mizo_translation: editingText.trim(),
        }),
      });
      const data = (await res.json()) as any;
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Edit save a hlawhchham');
      }
      onPostUpdated({ ...post, mizo_translation: editingText.trim() });
      setEditingId(null);
      setEditingText('');
    } catch (err: any) {
      setErrorMessage(err.message || 'Edit save laiin buaina a awm');
    } finally {
      setIsSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Info Banner */}
      <div className="p-3.5 rounded-xl bg-red-50/90 border border-red-200 flex items-center justify-between gap-3 text-xs text-red-950 shadow-xs">
        <div className="flex items-center gap-2 font-medium min-w-0">
          <Flame className="w-4 h-4 text-red-600 flex-shrink-0" />
          <span>
            <strong>Q2 (Manual Multi-Post Queue):</strong> Hetah hian auto-in a in-post lo ang. I duh hun hunah <strong>QUAD Post Now</strong> click la, Inkhel Xtra FB, Inkhel FB, WhatsApp Channel, Telegram, leh X (Twitter)-ah a rualin a in-post nghal ang.
          </span>
        </div>
        <span className="font-bold text-red-700 bg-white border border-red-200 px-2.5 py-0.5 rounded-full text-[11px] whitespace-nowrap flex-shrink-0">
          {q2Posts.length} queued
        </span>
      </div>

      {/* Add to Q2 Form */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
        {statusMessage && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center gap-2">
            <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-600" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
              <span>✏️</span>
              <span>Q2 Post Text (Mizo ṭawng):</span>
            </label>
            <span className="text-[11px] text-stone-500">{caption.length} characters</span>
          </div>

          <div className="flex items-center gap-1 mb-2 overflow-x-auto pb-1 pt-0.5 scrollbar-none">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleInsertEmoji(emoji)}
                className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg bg-stone-100 hover:bg-stone-200 active:scale-95 text-sm sm:text-base border border-stone-200/80 transition-all shadow-2xs flex-shrink-0 cursor-pointer"
                title={`Insert ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>

          <textarea
            ref={textareaRef}
            value={caption}
            onChange={(e) => {
              setCaption(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.max(160, e.target.scrollHeight)}px`;
            }}
            rows={5}
            placeholder="Q2-a dah tur caption hetah hian type lut rawh..."
            className="w-full bg-[#FFFDF7] focus:bg-white border border-stone-300 rounded-2xl p-4 text-[18px] leading-[1.65] text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500/30 min-h-[160px] resize-none overflow-hidden shadow-xs"
          />
        </div>

        {/* Image Upload or URL */}
        <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-stone-200 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <label className="text-xs font-semibold text-stone-700 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-stone-500" />
              <span>Thlalak (Photo):</span>
            </label>
            <div className="flex items-center gap-1 bg-stone-200/80 p-0.5 rounded-lg border border-stone-300 text-xs">
              <button
                type="button"
                onClick={() => setImageInputMode('upload')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  imageInputMode === 'upload'
                    ? 'bg-white text-stone-900 font-semibold shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Upload className="w-3 h-3 inline mr-1" />
                Upload File
              </button>
              <button
                type="button"
                onClick={() => setImageInputMode('url')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  imageInputMode === 'url'
                    ? 'bg-white text-stone-900 font-semibold shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <LinkIcon className="w-3 h-3 inline mr-1" />
                Paste URL
              </button>
            </div>
          </div>

          {imageInputMode === 'upload' ? (
            <div className="flex items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                id="q2-photo-upload"
              />
              <label
                htmlFor="q2-photo-upload"
                className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-dashed border-stone-300 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4 text-stone-500" />
                <span>Thlalak thlang rawh (Upload HD Photo)</span>
              </label>
            </div>
          ) : (
            <input
              type="url"
              value={photoUrl.startsWith('data:') ? '' : photoUrl}
              onChange={(e) => {
                setPhotoUrl(e.target.value);
                setPhotoPreview(e.target.value || null);
              }}
              placeholder="https://example.com/photo.jpg"
              className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-red-500"
            />
          )}

          {photoPreview && (
            <div className="relative inline-block">
              <img
                src={photoPreview}
                alt="Q2 Preview"
                className="max-h-48 rounded-xl border border-stone-200 object-contain bg-white"
              />
              <button
                type="button"
                onClick={handleClearImage}
                className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-stone-900 text-white flex items-center justify-center shadow-md hover:bg-red-600 cursor-pointer"
                title="Remove photo"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleAddToQ2}
          disabled={isSaving || !caption.trim()}
          className="w-full py-3 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-40 cursor-pointer shadow-xs"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Q2-ah a dah mek...</span>
            </>
          ) : (
            <>
              <PlusCircle className="w-4 h-4 text-amber-400" />
              <span>Add to Q2 Queue</span>
            </>
          )}
        </button>
      </div>

      {/* Queued Q2 Posts List */}
      {q2Posts.length === 0 ? (
        <div className="bg-white border border-stone-200/80 rounded-2xl p-10 text-center text-stone-500 text-sm">
          Q2-ah post dah khawm a la awm lo. A chunga form hmangin dah belh rawh.
        </div>
      ) : (
        <div className="space-y-4">
          {q2Posts.map((post, idx) => {
            const isPublishing = publishingId === post.id;
            const isDeleting = deletingId === post.id;
            const isEditing = editingId === post.id;

            return (
              <div
                key={post.id}
                className="bg-white border border-stone-200/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between gap-2 border-b border-stone-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 text-[11px] font-black">
                      Q2 #{idx + 1}
                    </span>
                    <span className="text-[11px] text-stone-400">
                      {new Date(post.created_at).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(post.id);
                          setEditingText(post.mizo_translation);
                        }}
                        className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer"
                        title="Edit text"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteQ2(post.id)}
                      disabled={isDeleting || isPublishing}
                      className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40 cursor-pointer"
                      title="Delete from Q2"
                    >
                      {isDeleting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {post.primary_image_url && (
                  <img
                    src={post.primary_image_url}
                    alt="Q2 Attachment"
                    className="max-h-64 rounded-xl border border-stone-200 object-contain bg-stone-50"
                  />
                )}

                {isEditing ? (
                  <div className="space-y-2">
                    <textarea
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      rows={4}
                      className="w-full border border-stone-300 rounded-xl p-3 text-sm text-stone-900 focus:outline-none focus:border-red-500"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setEditingText('');
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(post)}
                        disabled={isSavingEdit}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-stone-900 text-white hover:bg-stone-800 flex items-center gap-1 cursor-pointer"
                      >
                        {isSavingEdit ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        <span>Save</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-stone-800 whitespace-pre-wrap leading-relaxed">
                    {post.mizo_translation}
                  </p>
                )}

                <div className="pt-2 border-t border-stone-100 flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => handleQuadPublish(post)}
                    disabled={isPublishing || isEditing}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {isPublishing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>4-ah a post mek...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>QUAD Post Now (FBs + WA + TG + X)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
