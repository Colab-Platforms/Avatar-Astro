import { useEffect, useState } from 'react';
import { Check, Loader2, Mail, Orbit, Phone, Send, Sparkles, Flower2 } from 'lucide-react';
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
const SUPPORT_PHONE = '81088655655';

type Field = 'name' | 'email' | 'phone' | 'category' | 'subject' | 'message';
type Form = Record<Field, string>;
type Errors = Partial<Record<Field, string>>;

const EMPTY: Form = { name: '', email: '', phone: '', category: '', subject: '', message: '' };
// Same rules and limits the server applies (backend/src/utils/inquiry.ts), so problems show before sending.
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;
const MAX = { name: 100, email: 254, phone: 20, subject: 120, message: 2000 } as const;
// Optional; when given it must be 10 to 14 digits (an optional leading +), the same rule as the server.
const phoneDigits = (p: string) => p.replace(/[\s\-().]/g, '');
const PHONE_RE = /^\+?\d{10,14}$/;

function validate(f: Form): Errors {
  const e: Errors = {};
  if (f.name.trim().length < 2) e.name = 'Please enter your name.';
  else if (!isValidName(f.name)) e.name = NAME_FORMAT_MESSAGE;
  if (!EMAIL_RE.test(f.email.trim())) e.email = 'Please enter a valid email address.';
  if (!f.category) e.category = 'Please choose what your enquiry is about.';
  if (f.phone.trim() && !PHONE_RE.test(phoneDigits(f.phone.trim()))) e.phone = 'Please enter a valid phone number (10 to 14 digits).';
  if (f.subject.trim().length < 2) e.subject = 'Please enter a subject.';
  if (f.message.trim().length < 10) e.message = 'Please write at least 10 characters.';
  return e;
}

const TOPICS = [
  { icon: Orbit, title: 'Astrology & Kundli', text: 'Questions about Janma Kundli and astrological services.' },
  { icon: Sparkles, title: 'Tarot & Numerology', text: 'Enquiries about Tarot Reading and Namank Jyotish.' },
  { icon: Flower2, title: 'Spiritual Guidance', text: 'Questions about Inner Voice, Books and Mantras.' },
];

/** Decorative illustration (phone, envelope and @ seal in front of a zodiac wheel). The top 4% is trimmed and the edges fade into the page. */
const ContactIllustration = () => (
  <img
    src="/images/contact/contact-illustration.png"
    alt=""
    aria-hidden="true"
    width={519}
    height={255}
    decoding="async"
    draggable={false}
    className="h-auto w-full max-w-[32rem] select-none"
    style={{
      clipPath: 'inset(4% 0 0 0)',
      WebkitMaskImage: 'radial-gradient(ellipse 50% 52% at 50% 52%, #000 66%, transparent 100%)',
      maskImage: 'radial-gradient(ellipse 50% 52% at 50% 52%, #000 66%, transparent 100%)',
    }}
  />
);

const labelCls = 'mb-1 block text-[14px] font-semibold text-[#54202e]';
const inputCls =
  'w-full rounded-xl border border-[#54202e]/25 bg-[#FFFBF5] px-3.5 py-2 text-[16px] text-[#45232a] placeholder:text-[#8A6E5C] transition-colors focus:border-[#B8862F] focus:outline-none focus:ring-2 focus:ring-[#B96F58]/35 aria-[invalid=true]:border-[#9B2C1D] lg:text-[15px]';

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

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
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
      const result = await submitContact({
        name: form.name.trim(),
        email: form.email.trim(),
        ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
        category: form.category,
        subject: form.subject.trim(),
        website: String(new FormData(e.currentTarget).get("website") ?? ""),
        message: form.message.trim(),
      });
      if (result.ok) {
        setIsSubmitted(true);
        setForm(EMPTY);
      } else {
        // Keep what the visitor typed so they can fix it or retry; show server field errors where they belong.
        const f = (result.fields ?? {}) as Errors;
        setErrors({ category: f.category, name: f.name, email: f.email, phone: f.phone, subject: f.subject, message: f.message });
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
    <div className="relative z-10 pb-[calc(2rem+clamp(36px,5.5vw,84px))] pt-[72px] sm:pt-[4.5rem]">
      <div className="container mx-auto max-w-6xl px-4">
        <div className="grid items-start gap-6 lg:grid-cols-[55fr_45fr] lg:gap-10">
          {/* Left: heading, illustration, what we can help with */}
          <div>
            <header>
              <h1 className="t-h1 text-[#54202e]">Connect With Bhagya</h1>
              <p className="t-lead mt-2 max-w-xl text-[#805B58]">
                Every question deserves clarity. We&rsquo;re here to help you on your journey.
              </p>
              <div aria-hidden="true" className="mt-3 flex max-w-xl items-center gap-3">
                <span className="h-px flex-1 bg-gradient-to-r from-[#D9A38F] to-transparent" />
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#B96F58]" fill="currentColor"><path d="M12 1l2.4 8.6L23 12l-8.6 2.4L12 23l-2.4-8.6L1 12l8.6-2.4z" /></svg>
                <span className="h-px flex-1 bg-gradient-to-l from-[#D9A38F] to-transparent" />
              </div>
            </header>

            <div className="mt-3 flex justify-center lg:justify-start">
              <ContactIllustration />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 sm:flex-nowrap sm:gap-x-0">
              <a href={`tel:${SUPPORT_PHONE}`} className="group flex items-center gap-3 sm:flex-1">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#722E40]">
                  <Phone className="h-[18px] w-[18px] text-[#FFF4EC]" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold leading-snug text-[#54202e]">Call Us</span>
                  <span className="block text-[14.5px] text-[#805B58] group-hover:underline">{SUPPORT_PHONE}</span>
                </span>
              </a>
              <span aria-hidden="true" className="hidden h-10 w-px bg-[#D9A38F] sm:block" />
              <a href={`mailto:${SUPPORT_EMAIL}`} className="group flex items-center gap-3 sm:flex-1 sm:pl-6">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#722E40]">
                  <Mail className="h-[18px] w-[18px] text-[#FFF4EC]" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold leading-snug text-[#54202e]">Email Us</span>
                  <span className="block break-all text-[14.5px] text-[#805B58] group-hover:underline">{SUPPORT_EMAIL}</span>
                </span>
              </a>
            </div>

            <aside aria-label="How we can help" className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              {TOPICS.map(({ icon: Icon, title, text }) => (
                <div key={title} className="flex items-start gap-3 rounded-2xl border border-[#EBCBBE] bg-[#FFF8F3] p-3.5 shadow-[0_6px_18px_rgba(84,32,46,0.06)]">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#B8862F]/40 bg-[#B8862F]/10">
                    <Icon className="h-[17px] w-[17px] text-[#8A5A14]" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-home-serif text-[15px] font-semibold leading-snug text-[#45232a]">{title}</h3>
                    <p className="mt-0.5 text-[13.5px] leading-snug text-[#805B58]">{text}</p>
                  </div>
                </div>
              ))}
            </aside>
          </div>

          {/* Right: compact form card, as tall as its content */}
          <section
            aria-labelledby="contact-form-h"
            className="self-start rounded-[22px] border border-[#EBCBBE] bg-[#FFF4EC] p-5 shadow-[0_16px_44px_rgba(84,32,46,0.11),0_2px_6px_rgba(84,32,46,0.05)] sm:p-6"
          >
            <h2 id="contact-form-h" className="font-home-serif text-[22px] font-semibold text-[#54202e]">
              Send Your Enquiry
            </h2>
            <div aria-hidden="true" className="mb-4 mt-2 flex items-center gap-3">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#D9A38F]" />
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#B96F58]" fill="currentColor"><path d="M12 1l2.4 8.6L23 12l-8.6 2.4L12 23l-2.4-8.6L1 12l8.6-2.4z" /></svg>
              <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#D9A38F]" />
            </div>

            {isSubmitted ? (
              <div role="status" className="flex min-h-[320px] flex-col items-center justify-center text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#B8862F]/15">
                  <Check className="h-7 w-7 text-[#54202e]" aria-hidden="true" />
                </div>
                <h3 className="font-home-serif text-[20px] font-semibold text-[#45232a]">Message Sent!</h3>
                <p className="mt-1 max-w-sm text-[15px] text-[#805B58]">
                  Thank you. Our team has received your message and will reply by email.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate aria-busy={isSubmitting} className="space-y-3">
                <div>
                  <label htmlFor="contact-name" className={labelCls}>Your Name *</label>
                  <input type="text" name="website" autoComplete="off" tabIndex={-1} hidden />
                  <input {...fieldProps('name')} type="text" autoComplete="name" maxLength={MAX.name} className={inputCls} value={form.name} onChange={(e) => set('name', cleanNameInput(e.target.value))} />
                  {err('name')}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-email" className={labelCls}>Email Address *</label>
                    <input {...fieldProps('email')} type="email" autoComplete="email" maxLength={MAX.email} className={inputCls} value={form.email} onChange={(e) => set('email', e.target.value)} />
                    {err('email')}
                  </div>
                  <div>
                    <label htmlFor="contact-phone" className={labelCls}>
                      Contact Number <span className="font-normal text-[#805B58]">(Optional)</span>
                    </label>
                    <input
                      {...fieldProps('phone')}
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      maxLength={MAX.phone}
                      placeholder="e.g. +91 98765 43210"
                      className={inputCls}
                      value={form.phone}
                      onChange={(e) => set('phone', e.target.value.replace(/[^\d+\s\-()]/g, ''))}
                    />
                    {err('phone')}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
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
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#54202e] px-6 py-2.5 text-[15px] font-semibold tracking-wide text-[#FCEAE1] shadow-[0_6px_18px_rgba(84,32,46,0.25)] transition hover:bg-[#722E40] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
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
        </div>
      </div>
    </div>
  );
};

export default Contact;
