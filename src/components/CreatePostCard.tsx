import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  PlusCircle,
  Image as ImageIcon,
  Link as LinkIcon,
  Upload,
  X,
  Loader2,
  CheckCircle,
  AlertCircle,
  Clock,
  Undo2,
  Redo2,
  List,
  Trash2
} from 'lucide-react';
import { Post } from '../types';

const FacebookIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
  </svg>
);

const WhatsAppIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.007c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.275.072.376-.043c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.043.072.043.419-.101.824zM12 2C6.477 2 2 6.477 2 12c0 1.891.524 3.662 1.435 5.176L2 22l4.957-1.397C8.411 21.493 10.147 22 12 22c5.523 0 10-4.477 10-10S17.523 2 12 2z" />
  </svg>
);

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

interface CreatePostCardProps {
  onPostCreated: (newPost: Post) => void;
  onSwitchToQueue: () => void;
}

export const CreatePostCard: React.FC<CreatePostCardProps> = ({
  onPostCreated,
  onSwitchToQueue,
}) => {
  const [mizoCaption, setMizoCaption] = useState<string>(() => {
    try {
      return localStorage.getItem('xtra_create_post_draft') || '';
    } catch {
      return '';
    }
  });
  const [history, setHistory] = useState<string[]>([mizoCaption]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [authorName] = useState('Xtra Breaking');
  const [imageInputMode, setImageInputMode] = useState<'upload' | 'url'>('upload');

  const [isQueueing, setIsQueueing] = useState(false);
  const [publishingTarget, setPublishingTarget] = useState<'both' | 'fb_only' | 'quad' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Persist draft & auto-resize Google Keep-style note editor
  useEffect(() => {
    try {
      if (mizoCaption) {
        localStorage.setItem('xtra_create_post_draft', mizoCaption);
      } else {
        localStorage.removeItem('xtra_create_post_draft');
      }
    } catch {}

    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${Math.max(220, el.scrollHeight)}px`;
    }
  }, [mizoCaption]);

  const updateCaptionWithHistory = (nextText: string) => {
    setMizoCaption(nextText);
    const sliced = history.slice(0, historyIndex + 1);
    if (sliced[sliced.length - 1] !== nextText) {
      const nextHist = [...sliced.slice(-29), nextText];
      setHistory(nextHist);
      setHistoryIndex(nextHist.length - 1);
    }
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const nextIdx = historyIndex - 1;
      setHistoryIndex(nextIdx);
      setMizoCaption(history[nextIdx]);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextIdx = historyIndex + 1;
      setHistoryIndex(nextIdx);
      setMizoCaption(history[nextIdx]);
    }
  };

  // Quick insert emoji or snippet at current cursor position
  const handleInsertText = (snippet: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      updateCaptionWithHistory(mizoCaption + snippet);
      return;
    }

    const start = textarea.selectionStart ?? mizoCaption.length;
    const end = textarea.selectionEnd ?? mizoCaption.length;
    const updated = mizoCaption.substring(0, start) + snippet + mizoCaption.substring(end);
    updateCaptionWithHistory(updated);

    setTimeout(() => {
      textarea.focus();
      const nextPos = start + snippet.length;
      textarea.setSelectionRange(nextPos, nextPos);
    }, 0);
  };

  const handleInsertEmoji = (emoji: string) => handleInsertText(emoji);

  // Optimize and compress image on client before sending to API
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

          // Export as JPEG with 0.88 quality (super fast, crystal-clear HD for Facebook)
          const compressed = canvas.toDataURL('image/jpeg', 0.88);
          resolve(compressed);
        };
        img.onerror = () => resolve(rawData);
        img.src = rawData;
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  // Handle local image file upload (auto-compressed for mobile)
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

  // Clear selected image
  const handleClearImage = () => {
    setPhotoUrl('');
    setPhotoPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Synchronously clear caption, history, height, and localStorage draft
  const resetDraft = () => {
    try {
      localStorage.removeItem('xtra_create_post_draft');
    } catch {}
    setMizoCaption('');
    setHistory(['']);
    setHistoryIndex(0);
    if (textareaRef.current) {
      textareaRef.current.style.height = '220px';
    }
  };

  // Save to Queue (enters 15-minute drip queue and switches tab)
  const handleAddToQueue = async () => {
    if (!mizoCaption.trim()) {
      setErrorMessage('Facebook Caption (Mizo) hi chhut luh ngei ngei tur a ni.');
      return;
    }

    setIsQueueing(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mizo_translation: mizoCaption.trim(),
          original_text: mizoCaption.trim(),
          primary_image_url: photoUrl || null,
          author_name: authorName.trim() || 'Xtra Editorial',
          facebook_status: 'queued',
          publish_now: false,
        }),
      });

      const data = (await res.json()) as any;
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Queue-a dah a hlawhchham');
      }

      onPostCreated(data.post);
      // Reset form synchronously before switching tabs
      resetDraft();
      handleClearImage();

      // Immediately switch to the FB Queue tab as requested
      onSwitchToQueue();
    } catch (err: any) {
      setErrorMessage(err.message || 'Queue-a dah laiin buaina a awm');
    } finally {
      setIsQueueing(false);
    }
  };

  // Publish Immediately (either to FB Only, X/W/T/I, or QUAD)
  const handlePublishNow = async (target: 'both' | 'fb_only' | 'quad') => {
    if (!mizoCaption.trim()) {
      setErrorMessage('Facebook Caption (Mizo) hi chhut luh ngei ngei tur a ni.');
      return;
    }

    setPublishingTarget(target);
    setErrorMessage(null);

    const skipWhatsApp = target === 'fb_only';
    const skipTelegram = target === 'fb_only';
    const publishMainFb = target === 'quad';
    const publishInstagram = target === 'both' || target === 'fb_only';

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mizo_translation: mizoCaption.trim(),
          original_text: mizoCaption.trim(),
          primary_image_url: photoUrl || null,
          author_name: authorName.trim() || 'Xtra Editorial',
          publish_now: true,
          skip_whatsapp: skipWhatsApp,
          skip_telegram: skipTelegram,
          publish_main_fb: publishMainFb,
          publish_instagram: publishInstagram,
        }),
      });

      const data = (await res.json()) as any;
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Post a hlawhchham');
      }

      onPostCreated(data.post);
      let successMsg = '🎉 X/W/T/I: Facebook Page, WhatsApp, Telegram, leh Instagram-ah hlawhtling takin a in-post fel e!';
      if (target === 'fb_only') {
        successMsg = '🎉 Xtra Facebook Page leh Instagram-ah hlawhtling takin a in-post fel e!';
      } else if (target === 'quad') {
        successMsg = '🔥 QUAD: Xtra FB, Inkhel.com FB, WhatsApp Channel, leh Telegram Channel-ah a rualin a in-post fel thlap e!';
      }
      setStatusMessage(successMsg);
      // Reset form
      resetDraft();
      handleClearImage();
    } catch (err: any) {
      setErrorMessage(err.message || 'Post laiin buaina a awm');
    } finally {
      setPublishingTarget(null);
    }
  };

  return (
    <div className="bg-white border border-stone-200/90 rounded-2xl p-4 sm:p-6 shadow-xs mb-6">
      {/* Notifications */}
      {statusMessage && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center gap-2">
          <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-600" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="space-y-4">
        {/* Google Keep-style Mobile-Friendly Note Editor */}
        <div className="rounded-2xl bg-[#FFFDF7] border border-stone-300/90 focus-within:border-amber-500 focus-within:ring-2 focus-within:ring-amber-500/20 shadow-xs overflow-hidden transition-all">
          {/* Quick Emoji Bar */}
          <div className="flex items-center gap-1.5 px-3 py-2.5 bg-stone-50/80 border-b border-stone-200/80 overflow-x-auto scrollbar-none">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleInsertEmoji(emoji)}
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-white hover:bg-stone-100 active:scale-95 text-base border border-stone-200/80 transition-all shadow-2xs flex-shrink-0 cursor-pointer"
                title={`Insert ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>

          {/* Auto-expanding Keep-style Textarea */}
          <textarea
            ref={textareaRef}
            value={mizoCaption}
            onChange={(e) => updateCaptionWithHistory(e.target.value)}
            rows={7}
            placeholder="Note / Post tur hetah hian type lut rawh..."
            className="w-full bg-transparent px-4 py-4 sm:px-5 sm:py-4 text-[18px] leading-[1.65] tracking-[0.01em] text-stone-900 placeholder:text-stone-400 focus:outline-none font-normal min-h-[220px] resize-none overflow-hidden"
          />

          {/* Bottom Keep-style Action & Word Count Toolbar */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 bg-stone-50/70 border-t border-stone-200/70 text-xs text-stone-500">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyIndex <= 0}
                className="p-1.5 rounded-lg hover:bg-stone-200/70 text-stone-600 disabled:opacity-30 cursor-pointer"
                title="Undo"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={historyIndex >= history.length - 1}
                className="p-1.5 rounded-lg hover:bg-stone-200/70 text-stone-600 disabled:opacity-30 cursor-pointer"
                title="Redo"
              >
                <Redo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleInsertText(mizoCaption && !mizoCaption.endsWith('\n') ? '\n• ' : '• ')}
                className="px-2 py-1 rounded-lg hover:bg-stone-200/70 text-stone-600 flex items-center gap-1 font-semibold cursor-pointer"
                title="Insert Bullet Point"
              >
                <List className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Bullet</span>
              </button>
              {mizoCaption.length > 0 && (
                <button
                  type="button"
                  onClick={() => updateCaptionWithHistory('')}
                  className="px-2 py-1 rounded-lg hover:bg-red-50 text-stone-500 hover:text-red-600 flex items-center gap-1 font-semibold cursor-pointer"
                  title="Clear text"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Clear</span>
                </button>
              )}
            </div>

            <span className="text-[11px] font-medium text-stone-500 whitespace-nowrap">
              {mizoCaption.trim() ? mizoCaption.trim().split(/\s+/).length : 0} words · {mizoCaption.length} chars
            </span>
          </div>
        </div>

        {/* Section 3: Image Upload or URL */}
        <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-stone-200 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <label className="text-xs font-semibold text-stone-700 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-stone-500" />
              <span>3. Thlalak (Photo):</span>
            </label>
            <div className="flex items-center gap-1 bg-stone-200/80 p-0.5 rounded-lg border border-stone-300 text-xs">
              <button
                type="button"
                onClick={() => setImageInputMode('upload')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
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
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  imageInputMode === 'url'
                    ? 'bg-white text-stone-900 font-semibold shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <LinkIcon className="w-3 h-3 inline mr-1" />
                Image URL
              </button>
            </div>
          </div>

          {imageInputMode === 'upload' ? (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                id="photo-file-input"
              />
              <label
                htmlFor="photo-file-input"
                className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-stone-300 hover:border-amber-500 rounded-xl cursor-pointer bg-white transition-colors"
              >
                <Upload className="w-5 h-5 text-stone-500 mb-1" />
                <span className="text-xs text-stone-800 font-medium">
                  {photoPreview ? 'Thlalak thlak duh chuan click rawh' : 'Thlalak upload nan hetah hian click rawh'}
                </span>
                <span className="text-[11px] text-stone-500 mt-0.5">
                  PNG, JPG, WEBP (up to 10MB)
                </span>
              </label>
            </div>
          ) : (
            <div>
              <input
                type="url"
                value={photoUrl}
                onChange={(e) => {
                  setPhotoUrl(e.target.value);
                  setPhotoPreview(e.target.value);
                }}
                placeholder="https://pbs.twimg.com/media/...jpg"
                className="w-full bg-white border border-stone-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-amber-500"
              />
            </div>
          )}

          {/* Photo Live Preview */}
          {photoPreview && (
            <div className="relative mt-2 rounded-xl overflow-hidden border border-stone-300 max-h-56 bg-stone-100 group">
              <img
                src={photoPreview}
                alt="Upload preview"
                className="w-full h-48 object-cover"
              />
              <button
                type="button"
                onClick={handleClearImage}
                className="absolute top-2 right-2 p-1.5 rounded-lg bg-stone-900/80 hover:bg-red-600 text-white transition-colors"
                title="Paih rawh"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Action Buttons: 1 Single Line on Mobile */}
        <div className="grid grid-cols-4 gap-1.5 pt-2 sm:flex sm:items-center sm:justify-end sm:gap-2">
          {/* QUAD: Red button for Xtra FB + Main FB + WhatsApp + Telegram */}
          <button
            type="button"
            onClick={() => handlePublishNow('quad')}
            disabled={publishingTarget !== null || isQueueing || !mizoCaption.trim()}
            className="inline-flex items-center justify-center gap-1 px-2 sm:px-3.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold transition-all disabled:opacity-40 shadow-xs whitespace-nowrap min-w-0"
            title="Xtra FB + Inkhel.com FB + WhatsApp Channel + Telegram Channel-a post rualna"
          >
            {publishingTarget === 'quad' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin flex-shrink-0" />
                <span className="truncate text-[11px] sm:text-sm">QUAD...</span>
              </>
            ) : (
              <span className="truncate">QUAD</span>
            )}
          </button>

          {/* + Schedule */}
          <button
            type="button"
            onClick={handleAddToQueue}
            disabled={isQueueing || publishingTarget !== null || !mizoCaption.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-2 sm:px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs sm:text-sm font-semibold transition-all disabled:opacity-40 shadow-xs whitespace-nowrap min-w-0"
            title="Add to Facebook scheduled queue (posts to Xtra FB, WhatsApp & Telegram)"
          >
            {isQueueing ? (
              <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin flex-shrink-0" />
            ) : (
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-700 flex-shrink-0" />
            )}
            <span className="truncate">+ Schedule</span>
          </button>

          {/* Post to Xtra FB & Instagram (No WhatsApp/Telegram) */}
          <button
            type="button"
            onClick={() => handlePublishNow('fb_only')}
            disabled={publishingTarget !== null || isQueueing || !mizoCaption.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition-all disabled:opacity-40 shadow-xs whitespace-nowrap min-w-0"
            title="Xtra Facebook Page leh Instagram-a post rualna (No WhatsApp/Telegram)"
          >
            {publishingTarget === 'fb_only' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin flex-shrink-0" />
                <span className="truncate text-[11px] sm:text-sm">FB & IG...</span>
              </>
            ) : (
              <>
                <FacebookIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                <span className="truncate">Xtra FB & Insta</span>
              </>
            )}
          </button>

          {/* Post to Xtra FB, WhatsApp, Telegram & Instagram (X/W/T/I) */}
          <button
            type="button"
            onClick={() => handlePublishNow('both')}
            disabled={publishingTarget !== null || isQueueing || !mizoCaption.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-2 sm:px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-all disabled:opacity-40 shadow-xs whitespace-nowrap min-w-0"
            title="Facebook Page, WhatsApp, Telegram, leh Instagram-a post rualna"
          >
            {publishingTarget === 'both' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin flex-shrink-0" />
                <span className="truncate text-[11px] sm:text-sm">Posting...</span>
              </>
            ) : (
              <span className="truncate">X/W/T/I</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
