import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/contexts/ToastContext';
import { recognitionApi } from '@/api/client';
import { CATEGORIES, type CategoryKey } from '@/types';
import { AppLayout } from '@/components/AppLayout';
import { CategorySelector } from '@/components/CategorySelector';
import { RecipientChipInput } from '@/components/RecipientChipInput';
import { EmailPreview } from '@/components/EmailPreview';
import { SuccessAnimation } from '@/components/SuccessAnimation';
import { buildSubject } from '@/lib/utils';

const MAX_MESSAGE = 900;

interface ParsedEmails {
  valid: string[];
  invalid: string[];
}

export function RecognitionFormPage() {
  const { authenticated, loading: authLoading, email: userEmail } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Auth guard
  useEffect(() => {
    if (!authLoading && !authenticated) navigate('/login', { replace: true });
  }, [authLoading, authenticated, navigate]);

  // Form state
  const [category, setCategory] = useState<CategoryKey | ''>('');
  const [recipientsRaw, setRecipientsRaw] = useState('');
  const [parsedEmails, setParsedEmails] = useState<ParsedEmails>({ valid: [], invalid: [] });
  const [customNames, setCustomNames] = useState('');
  const [customNamesEdited, setCustomNamesEdited] = useState(false);
  const [message, setMessage] = useState('');
  const [senderName, setSenderName] = useState('');
  const [bccSelf, setBccSelf] = useState(false);
  const [subject, setSubject] = useState('');
  const [subjectOverride, setSubjectOverride] = useState(false);
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState<{ category: CategoryKey; count: number } | null>(null);

  // Auto-populate sender name from logged-in email
  useEffect(() => {
    if (userEmail && !senderName) {
      const localPart = userEmail.split('@')[0].replace(/_/g, '.');
      const formattedName = localPart
        .split('.')
        .map(p => p.charAt(0).toUpperCase() + p.slice(1))
        .join(' ');
      setSenderName(formattedName);
    }
  }, [userEmail, senderName]);

  // Auto-prepopulate message
  useEffect(() => {
    if (!category) return;
    const templates: Record<CategoryKey, string> = {
      innovation: "I'd like to recognize the exceptional innovative thinking demonstrated recently. Your creative approach has truly made a difference.",
      individual: "Thank you for your outstanding individual contribution. Your dedication and hard work do not go unnoticed.",
      leadership: "I want to express my appreciation for the excellent leadership you've shown. Your guidance inspires the team.",
      team: "A huge thank you to the team for the incredible collaboration and effort on our recent milestones.",
    };
    // Only auto-fill if empty or matches an existing template
    if (!message || Object.values(templates).includes(message)) {
      setMessage(templates[category as CategoryKey]);
    }
  }, [category]);

  // Debounced email validation
  const validationTimer = useRef<ReturnType<typeof setTimeout>>();
  const handleRecipientsChange = useCallback((raw: string) => {
    setRecipientsRaw(raw);
    clearTimeout(validationTimer.current);
    validationTimer.current = setTimeout(async () => {
      if (!raw.trim()) { setParsedEmails({ valid: [], invalid: [] }); return; }
      try {
        const result = await recognitionApi.validateEmails(raw);
        setParsedEmails(result);
      } catch {/* ignore */}
    }, 400);
  }, []);

  // Auto-generate subject
  useEffect(() => {
    if (!subjectOverride && category && parsedEmails.valid.length > 0) {
      const cat = CATEGORIES[category as CategoryKey];
      setSubject(buildSubject(cat.subjectPattern, parsedEmails.valid[0], customNames));
    }
  }, [category, parsedEmails.valid, subjectOverride, customNames]);

  // Auto-populate display names from oracle email addresses
  useEffect(() => {
    if (customNamesEdited) return; // user has manually typed — don't overwrite
    if (parsedEmails.valid.length === 0) {
      setCustomNames('');
      return;
    }
    const autoNames = parsedEmails.valid
      .map(email => {
        const local = email.split('@')[0].replace(/_/g, '.');
        return local.split('.').map((p: string) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
      })
      .join(', ');
    setCustomNames(autoNames);
  }, [parsedEmails.valid, customNamesEdited]);

  const isTeam = category === 'team';
  const canSend =
    category &&
    parsedEmails.valid.length > 0 &&
    parsedEmails.invalid.length === 0 &&
    message.trim().length > 0 &&
    senderName.trim().length > 0 &&
    (!isTeam || customNames.trim().length > 0) &&
    !sending;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    setSending(true);
    try {
      const res = await recognitionApi.send({
        sender_name: senderName,
        recipients_raw: recipientsRaw,
        category: category as string,
        message,
        subject: subjectOverride ? subject : undefined,
        bcc_sender: bccSelf,
        custom_names: customNames.trim() || undefined,
      });
      setSuccess({ category: category as CategoryKey, count: res.recipients.length });
      showToast('success', `Recognition sent to ${res.recipients.length} recipient(s)!`);
      // Reset form natively
      setCategory('');
      setRecipientsRaw('');
      setParsedEmails({ valid: [], invalid: [] });
      setCustomNames('');
      setCustomNamesEdited(false);
      setMessage('');
      setSubject('');
      setSubjectOverride(false);
      
      setBccSelf(false);
      setSubjectOverride(false);
      setBccSelf(false);
    } catch (err: any) {
      showToast('error', err.message || 'Failed to send. Please try again.');
    } finally {
      setSending(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-muted-foreground">Loading…</p>
        </div>
      </div>
    );
  }

  return (
    <AppLayout>
      {success && (
        <SuccessAnimation
          category={success.category}
          recipientCount={success.count}
          onClose={() => setSuccess(null)}
        />
      )}

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Send Recognition</h1>
        <p className="text-muted-foreground mt-1 text-sm">Celebrate your colleagues with a beautifully formatted email.</p>
      </div>

      <form onSubmit={handleSend}>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* ── LEFT FORM PANEL ── */}
          <div className="space-y-6">

            {/* Category */}
            <section className="bg-white rounded-2xl border border-border p-6 shadow-sm">
              <h2 className="font-semibold text-sm text-foreground mb-4 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-bold">1</span>
                Recognition Category
              </h2>
              <CategorySelector value={category} onChange={setCategory} />
            </section>

            {/* Recipients */}
            <section className="bg-white rounded-2xl border border-border p-6 shadow-sm">
              <h2 className="font-semibold text-sm text-foreground mb-4 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-bold">2</span>
                Recipients
              </h2>
              <RecipientChipInput
                value={recipientsRaw}
                onChange={handleRecipientsChange}
                validEmails={parsedEmails.valid}
                invalidEmails={parsedEmails.invalid}
              />
              {parsedEmails.invalid.length > 0 && (
                <p className="text-xs text-destructive mt-2 font-medium">
                  ⚠️ Fix invalid addresses before sending. They will not be accepted.
                </p>
              )}
            </section>

            {/* Custom Names */}
            <section className="bg-white rounded-2xl border border-border p-6 shadow-sm">
              <h2 className="font-semibold text-sm text-foreground mb-1 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-bold">3</span>
                Recipient Display Names
                {isTeam ? (
                  <span className="ml-auto text-[10px] font-bold uppercase tracking-widest text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">Required for Team</span>
                ) : (
                  <span className="ml-auto text-[10px] text-muted-foreground">Optional</span>
                )}
              </h2>
              <p className="text-xs text-muted-foreground mb-3">
                {isTeam
                  ? 'Team emails may not follow oracle naming — enter the names to greet them properly.'
                  : 'Leave blank to auto-extract from oracle emails (e.g. holger.leister → Holger Leister).'}
              </p>
              <input
                type="text"
                value={customNames}
                onChange={e => {
                  setCustomNames(e.target.value);
                  setCustomNamesEdited(e.target.value.trim() !== ''); // reset auto-fill if cleared
                }}
                placeholder={isTeam ? 'e.g. Orachk Team' : 'Optional — auto-extracted if blank'}
                required={isTeam}
                className={`w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all
                           ${isTeam && customNames.trim() === '' ? 'border-amber-400 bg-amber-50/50' : 'border-input bg-background'}`}
              />
              {isTeam && customNames.trim() === '' && (
                <p className="text-xs text-amber-600 mt-1.5 font-medium">⚠️ Names are required for Team Recognition.</p>
              )}
            </section>

            {/* Message */}
            <section className="bg-white rounded-2xl border border-border p-6 shadow-sm">
              <h2 className="font-semibold text-sm text-foreground mb-4 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-bold">4</span>
                Recognition Message
              </h2>
              <textarea
                value={message}
                onChange={e => setMessage(e.target.value.slice(0, MAX_MESSAGE))}
                placeholder="Write a meaningful, specific recognition message…"
                rows={5}
                className="w-full px-3 py-2.5 rounded-xl border border-input bg-background text-sm
                           focus:outline-none focus:ring-2 focus:ring-ring resize-none transition-all"
              />
              <div className="flex justify-end mt-1.5">
                <span className={`text-xs ${message.length >= MAX_MESSAGE ? 'text-destructive' : 'text-muted-foreground'}`}>
                  {message.length}/{MAX_MESSAGE}
                </span>
              </div>
            </section>

            {/* Sender + Subject */}
            <section className="bg-white rounded-2xl border border-border p-6 shadow-sm">
              <h2 className="font-semibold text-sm text-foreground mb-4 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-bold">5</span>
                Sender Details
              </h2>
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1.5">Your Name</label>
                  <input
                    type="text"
                    value={senderName}
                    onChange={e => setSenderName(e.target.value)}
                    placeholder="Jane Smith"
                    className="w-full px-3 py-2.5 rounded-xl border border-input bg-background text-sm
                               focus:outline-none focus:ring-2 focus:ring-ring transition-all"
                  />
                </div>
              </div>

              {/* BCC toggle */}
              <label className="flex items-center gap-3 mt-4 cursor-pointer group">
                <div
                  className={`relative w-10 h-5.5 rounded-full transition-all cursor-pointer ${bccSelf ? 'bg-primary' : 'bg-muted'}`}
                  style={{ height: '22px' }}
                  onClick={() => setBccSelf(b => !b)}
                >
                  <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${bccSelf ? 'left-5' : 'left-0.5'}`} />
                </div>
                <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">
                  BCC myself on this email
                </span>
              </label>

              {/* Subject */}
              <div className="mt-4">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Subject Line</label>
                  <button
                    type="button"
                    onClick={() => setSubjectOverride(v => !v)}
                    className="text-xs text-primary hover:underline"
                  >
                    {subjectOverride ? '↩ Use auto-generated' : '✏️ Override'}
                  </button>
                </div>
                <input
                  type="text"
                  value={subject}
                  onChange={e => { setSubject(e.target.value); setSubjectOverride(true); }}
                  readOnly={!subjectOverride}
                  placeholder="Subject will be auto-generated…"
                  className={`w-full px-3 py-2.5 rounded-xl border border-input text-sm transition-all
                             focus:outline-none focus:ring-2 focus:ring-ring
                             ${subjectOverride ? 'bg-background' : 'bg-muted/60 text-muted-foreground cursor-default'}`}
                />
              </div>
            </section>

            {/* Submit */}
            <button
              type="submit"
              disabled={!canSend}
              className={`
                w-full py-4 px-8 rounded-2xl font-bold text-white text-base
                transition-all duration-300 shadow-lg
                ${canSend
                  ? `hover:shadow-xl hover:scale-[1.01] active:scale-[0.99] ${
                      category ? getCategoryGradient(category) : 'bg-gradient-to-r from-indigo-500 to-violet-600'
                    }`
                  : 'bg-muted text-muted-foreground cursor-not-allowed'}
              `}
            >
              {sending ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  Sending Recognition…
                </span>
              ) : (
                `✉️ Send ${category ? CATEGORIES[category as CategoryKey].label + ' ' : ''}Recognition`
              )}
            </button>
          </div>

          {/* ── RIGHT PREVIEW PANEL ── */}
          <div>
            <div className="sticky top-20 bg-white rounded-2xl border border-border p-4 shadow-sm" style={{ minHeight: '600px' }}>
              <EmailPreview
                category={category}
                senderName={senderName}
                message={message}
                recipientsRaw={recipientsRaw}
                customNames={customNames}
              />
            </div>
          </div>
        </div>
      </form>
    </AppLayout>
  );
}

function getCategoryGradient(cat: CategoryKey | ''): string {
  const map: Record<CategoryKey, string> = {
    innovation: 'bg-gradient-to-r from-indigo-500 to-violet-600',
    individual: 'bg-gradient-to-r from-emerald-500 to-emerald-700',
    leadership: 'bg-gradient-to-r from-blue-600 to-blue-800',
    team: 'bg-gradient-to-r from-amber-500 to-amber-700',
  };
  return cat ? map[cat] : 'bg-gradient-to-r from-indigo-500 to-violet-600';
}
