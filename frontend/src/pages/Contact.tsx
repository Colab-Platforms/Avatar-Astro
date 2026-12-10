import { useEffect, useState } from 'react';
import { Check, Loader2, Mail, Orbit, Send, Sparkles, Flower2 } from 'lucide-react';
import { submitContact } from '@/lib/inquiry';
import { cleanNameInput, isValidName, NAME_FORMAT_MESSAGE } from '@/lib/inputRules';

const CATEGORIES = [
  'Astrologer Consultation',
  'Janma Kundli',
  'Tarot Reading',
  'Namank Jyotish',
  'Inner Voice',
  'Books & Mantras',
  'General Enquiry',
] as const;

const SUPPORT_EMAIL = 'support@mybhagya.com';

type Field = 'name' | 'email' | 'category' | 'subject' | 'message';
type Form = Record<Field, string>;
type Errors = Partial<Record<Field, string>>;

const EMPTY: Form = { name: '', email: '', category: '', subject: '', message: '' };
// Same rules and limits the server applies (backend/src/utils/inquiry.ts), so problems show before sending.
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;
const MAX = { name: 100, email: 254, subject: 120, message: 2000 } as const;

function validate(f: Form): Errors {
  const e: Errors = {};
  if (f.name.trim().length < 2) e.name = 'Please enter your name.';
  else if (!isValidName(f.name)) e.name = NAME_FORMAT_MESSAGE;
  if (!EMAIL_RE.test(f.email.trim())) e.email = 'Please enter a valid email address.';
  if (!f.category) e.category = 'Please choose what your enquiry is about.';
  if (f.subject.trim().length < 2) e.subject = 'Please enter a subject.';
  if (f.message.trim().length < 10) e.message = 'Please write at least 10 characters.';
  return e;
}

const TOPICS = [
  { icon: Orbit, title: 'Astrology & Kundli', text: 'Questions about Janma Kundli and astrological services.' },
  { icon: Sparkles, title: 'Tarot & Numerology', text: 'Enquiries about Tarot Reading and Namank Jyotish.' },
  { icon: Flower2, title: 'Spiritual Guidance', text: 'Questions about Inner Voice, Books and Mantras.' },
];

/** A faint constellation and orbit drawn behind the heading. Purely decorative. */
const CelestialDecor = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 520 140"
    className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[140px] w-[520px] max-w-[95vw] -translate-x-1/2 -translate-y-1/2 text-[#B8862F] opacity-40"
    fill="none"
  >
    <ellipse cx="260" cy="70" rx="235" ry="52" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2 6" />
    <polyline points="34,92 70,58 104,74 138,40" stroke="currentColor" strokeWidth="0.8" />
    <polyline points="382,34 420,62 452,48 488,86" stroke="currentColor" strokeWidth="0.8" />
    {[
      [34, 92], [70, 58], [104, 74], [138, 40], [382, 34], [420, 62], [452, 48], [488, 86],
    ].map(([x, y]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r="2.2" fill="currentColor" />
    ))}
    {[[180, 18], [330, 120], [246, 128], [300, 16]].map(([x, y]) => (
      <path key={`${x}-${y}`} d={`M${x} ${y - 5}L${x + 1.4} ${y - 1.4}L${x + 5} ${y}L${x + 1.4} ${y + 1.4}L${x} ${y + 5}L${x - 1.4} ${y + 1.4}L${x - 5} ${y}L${x - 1.4} ${y - 1.4}Z`} fill="currentColor" />
    ))}
  </svg>
);

const labelCls = 'mb-1.5 block text-[14px] font-semibold text-[#592209]';
const inputCls =
  'w-full rounded-xl border border-[#592209]/25 bg-[#FFFBF5] px-3.5 py-2.5 text-[16px] text-[#301607] placeholder:text-[#8A6E5C] transition-colors focus:border-[#B8862F] focus:outline-none focus:ring-2 focus:ring-[#E58A45]/35 aria-[invalid=true]:border-[#9B2C1D] lg:text-[15px]';

const Contact = () => {
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    if (!isSubmitted) return;
    const t = setTimeout(() => setIsSubmitted(false), 8000);
    return () => clearTimeout(t);
  }, [isSubmitted]);

  const set = (k: Field, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const found = validate(form);
    setErrors(found);
    setServerError('');
    const first = (Object.keys(found) as Field[])[0];
    if (first) {
      document.getElementById(`contact-${first}`)?.focus();
      return;
    }
    setIsSubmitting(true);
    try {
      // The contact API has no category field, so the category leads the subject line the team receives.
      const result = await submitContact({
        name: form.name.trim(),
        email: form.email.trim(),
        subject: `${form.category} – ${form.subject.trim()}`,
        message: form.message.trim(),
      });
      if (result.ok) {
        setIsSubmitted(true);
        setForm(EMPTY);
      } else {
        // Keep what the visitor typed so they can fix it or retry; show server field errors where they belong.
        const f = (result.fields ?? {}) as Errors;
        setErrors({ name: f.name, email: f.email, subject: f.subject, message: f.message });
        setServerError(result.message || "We couldn't send your message. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const fieldProps = (k: Field) => ({
    id: `contact-${k}`,
    name: k,
    'aria-invalid': !!errors[k],
    'aria-describedby': errors[k] ? `contact-${k}-err` : undefined,
  });
  const err = (k: Field) =>
    errors[k] ? (
      <p id={`contact-${k}-err`} className="mt-1 text-[13px] font-medium text-[#9B2C1D]">
        {errors[k]}
      </p>
    ) : null;

  return (
    <div className="relative z-10 pb-12 pt-[72px] sm:pt-14">
      <div className="container mx-auto max-w-6xl px-4">
        <header className="relative isolate mb-6 text-center lg:mb-7">
          <CelestialDecor />
          <h1 className="t-h1 text-[#301607]">Connect With Bhagya</h1>
          <p className="t-lead mx-auto mt-2 max-w-xl text-[#4A2E1F]">
            Every question deserves clarity. We&rsquo;re here to help you on your journey.
          </p>
        </header>

        <div className="grid items-start gap-5 lg:grid-cols-[1.45fr_1fr] lg:gap-6">
          {/* Form */}
          <section
            aria-labelledby="contact-form-h"
            className="rounded-2xl border border-[#592209]/15 bg-[#FBF5EC] p-5 shadow-[0_10px_30px_rgba(89,34,9,0.08)] sm:p-6"
          >
            <h2 id="contact-form-h" className="mb-4 font-home-serif text-[20px] font-semibold text-[#592209]">
              Send Your Enquiry
            </h2>

            {isSubmitted ? (
              <div role="status" className="flex min-h-[320px] flex-col items-center justify-center text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#B8862F]/15">
                  <Check className="h-7 w-7 text-[#592209]" aria-hidden="true" />
                </div>
                <h3 className="font-home-serif text-[20px] font-semibold text-[#301607]">Message Sent!</h3>
                <p className="mt-1 max-w-sm text-[15px] text-[#4A2E1F]">
                  Thank you. Our team has received your message and will reply by email.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate aria-busy={isSubmitting} className="space-y-3.5">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-name" className={labelCls}>Your Name *</label>
                    <input {...fieldProps('name')} type="text" autoComplete="name" maxLength={MAX.name} className={inputCls} value={form.name} onChange={(e) => set('name', cleanNameInput(e.target.value))} />
                    {err('name')}
                  </div>
                  <div>
                    <label htmlFor="contact-email" className={labelCls}>Email Address *</label>
                    <input {...fieldProps('email')} type="email" autoComplete="email" maxLength={MAX.email} className={inputCls} value={form.email} onChange={(e) => set('email', e.target.value)} />
                    {err('email')}
                  </div>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-category" className={labelCls}>Enquiry Category *</label>
                    <select {...fieldProps('category')} className={inputCls} value={form.category} onChange={(e) => set('category', e.target.value)}>
                      <option value="">Choose a category</option>
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    {err('category')}
                  </div>
                  <div>
                    <label htmlFor="contact-subject" className={labelCls}>Subject *</label>
                    <input {...fieldProps('subject')} type="text" maxLength={MAX.subject} className={inputCls} value={form.subject} onChange={(e) => set('subject', e.target.value)} />
                    {err('subject')}
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-message" className={labelCls}>Your Message *</label>
                  <textarea {...fieldProps('message')} rows={4} maxLength={MAX.message} className={`${inputCls} resize-y`} value={form.message} onChange={(e) => set('message', e.target.value)} />
                  {err('message')}
                </div>

                {serverError && (
                  <div role="alert" className="rounded-lg border border-[#9B2C1D]/30 bg-[#9B2C1D]/[0.06] px-4 py-2.5 text-[14px] text-[#7A2216]">
                    {serverError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#592209] px-6 py-3 text-[15px] font-semibold tracking-wide text-[#F5E9D6] shadow-[0_6px_18px_rgba(89,34,9,0.25)] transition hover:bg-[#461B07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E58A45] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Sending…
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" aria-hidden="true" /> Send Enquiry
                    </>
                  )}
                </button>
              </form>
            )}
          </section>

          {/* Topic cards */}
          <aside aria-label="How we can help" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {TOPICS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex items-start gap-3.5 rounded-2xl border border-[#592209]/15 bg-[#FBF5EC] p-4 shadow-[0_6px_18px_rgba(89,34,9,0.06)]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#B8862F]/40 bg-[#B8862F]/10">
                  <Icon className="h-[18px] w-[18px] text-[#8A5A14]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-home-serif text-[16px] font-semibold leading-snug text-[#301607]">{title}</h3>
                  <p className="mt-0.5 text-[14px] leading-snug text-[#4A2E1F]">{text}</p>
                </div>
              </div>
            ))}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="group flex items-start gap-3.5 rounded-2xl border border-[#B8862F]/45 bg-[#F5E9D6] p-4 shadow-[0_6px_18px_rgba(89,34,9,0.08)] transition-colors hover:border-[#B8862F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E58A45]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#592209]">
                <Mail className="h-[18px] w-[18px] text-[#F5E9D6]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="font-home-serif text-[16px] font-semibold leading-snug text-[#301607]">Email</h3>
                <p className="mt-0.5 break-all text-[14px] font-medium text-[#592209] underline-offset-2 group-hover:underline">{SUPPORT_EMAIL}</p>
              </div>
            </a>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default Contact;
