import { useEffect, useState } from 'react';
import { recognitionApi } from '@/api/client';
import { CATEGORIES, type CategoryKey } from '@/types';
import { cn } from '@/lib/utils';

interface EmailPreviewProps {
  category: CategoryKey | '';
  senderName: string;
  message: string;
  recipientsRaw?: string;
  customNames?: string;
}

export function EmailPreview({ category, senderName, message, recipientsRaw = '', customNames = '' }: EmailPreviewProps) {
  const [html, setHtml] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!category) {
      setHtml(null);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await recognitionApi.previewHtml(
          category,
          senderName || 'Your Name',
          message || 'Your recognition message will appear here.',
          recipientsRaw,
          customNames,
        );
        setHtml(res.html);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }, 600); // Debounce 600ms

    return () => clearTimeout(timer);
  }, [category, senderName, message, recipientsRaw, customNames]);

  const cat = category ? CATEGORIES[category] : null;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-2 mb-3">
        <div
          className="w-2 h-2 rounded-full"
          style={{ backgroundColor: cat?.colorPrimary ?? '#94a3b8' }}
        />
        <span className="text-sm font-semibold text-foreground">Live Preview</span>
        {loading && (
          <svg className="animate-spin h-3.5 w-3.5 text-muted-foreground ml-auto" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
          </svg>
        )}
      </div>

      {/* Preview frame */}
      <div className="flex-1 rounded-xl border border-border bg-white overflow-hidden shadow-inner">
        {!category ? (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center">
            <div className="text-4xl mb-3">📧</div>
            <p className="text-sm text-muted-foreground font-medium">
              Select a recognition category to see a live email preview
            </p>
          </div>
        ) : error ? (
          <div className="h-full flex items-center justify-center p-8 text-center">
            <p className="text-sm text-destructive">{error}</p>
          </div>
        ) : loading && !html ? (
          <div className="p-4 space-y-3">
            <div className="skeleton h-40 w-full rounded-lg" />
            <div className="skeleton h-4 w-3/4" />
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-4 w-5/6" />
            <div className="skeleton h-20 w-full rounded-lg" />
          </div>
        ) : html ? (
          <iframe
            srcDoc={html}
            title="Email Preview"
            className="w-full h-full border-0"
            style={{ minHeight: '600px' }}
            sandbox="allow-same-origin"
          />
        ) : null}
      </div>
    </div>
  );
}
