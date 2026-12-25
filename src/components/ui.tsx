import { useId, useRef, useState, type ReactNode } from 'react';
import { useT } from '../i18n';
import { copyText } from '../lib/clipboard';
import { IconCheck, IconCopy } from './icons';
import { useToast } from './Toast';
import { AnnoLabel } from './annotations';
import { PRESET_IDS } from '../core/shadow';
import { setLab, useAppState } from '../core/store';

/* ------------------------------------------------------------------ */
/* Slider                                                              */
/* ------------------------------------------------------------------ */

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  ariaLabel?: string;
}

export function Slider({ label, value, min, max, step, onChange, format, ariaLabel }: SliderProps) {
  const id = useId();
  const display = format ? format(value) : String(value);
  return (
    <div className="field">
      <label htmlFor={id}>
        <span>{label}</span>
        <span className="field-value">{display}</span>
      </label>
      <input
        id={id}
        type="range"
        className="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel ?? label}
        aria-valuetext={display}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Segmented control                                                   */
/* ------------------------------------------------------------------ */

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  ariaLabel,
}: {
  label?: string;
  value: T;
  options: ReadonlyArray<SegmentedOption<T>>;
  onChange: (value: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div className="field">
      {label ? <span className="field-label">{label}</span> : null}
      <div className="segmented" role="group" aria-label={ariaLabel ?? label ?? 'options'}>
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            aria-pressed={opt.value === value}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Switch                                                              */
/* ------------------------------------------------------------------ */

export function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className="switch"
      onClick={() => onChange(!checked)}
    >
      <span className="switch-track" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Copy button                                                         */
/* ------------------------------------------------------------------ */

export function CopyButton({
  text,
  label,
  className = 'btn btn-sm',
  onCopied,
}: {
  text: string;
  label: string;
  className?: string;
  onCopied?: (ok: boolean) => void;
}) {
  const { t } = useT();
  const [done, setDone] = useState(false);
  const timer = useRef<number | null>(null);

  async function handle() {
    const ok = await copyText(text);
    setDone(true);
    onCopied?.(ok);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setDone(false), 1600);
  }

  return (
    <button type="button" className={className} onClick={handle} aria-label={label}>
      {done ? <IconCheck width={13} height={13} /> : <IconCopy width={13} height={13} />}
      <span>{done ? t.ui.copied : label}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Code block                                                          */
/* ------------------------------------------------------------------ */

export function CodeBlock({
  code,
  label,
  maxHeight = 260,
}: {
  code: string;
  label?: string;
  maxHeight?: number;
}) {
  const { t } = useT();
  const toast = useToast();
  return (
    <div className="codeblock">
      <div className="codeblock-head">
        <span>{label ?? t.ui.liveOutput}</span>
        <CopyButton
          text={code}
          label={t.ui.copy}
          onCopied={(ok) => toast.show(ok ? t.ui.copied : t.ui.copyFailed)}
        />
      </div>
      <pre style={{ maxHeight }} tabIndex={0} aria-label={label ?? t.ui.liveOutput}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lab frame + section                                                 */
/* ------------------------------------------------------------------ */

export function LabFrame({
  fig,
  caption,
  onReset,
  children,
}: {
  fig: string;
  caption: string;
  onReset: () => void;
  children: ReactNode;
}) {
  const { t } = useT();
  return (
    <figure className="lab-frame">
      <div className="lab-body">{children}</div>
      <figcaption className="plate-foot">
        <p className="plate-caption">
          <b>{fig}</b>
          {caption}
        </p>
        <button type="button" className="plate-reset" onClick={onReset} aria-label={t.ui.resetAria}>
          {t.ui.reset}
        </button>
      </figcaption>
    </figure>
  );
}

export function LabSection({
  id,
  kicker,
  title,
  lede,
  paragraphs,
  takeaway,
  children,
}: {
  id: string;
  kicker: string;
  title: string;
  lede: string;
  paragraphs: string[];
  takeaway: string;
  children: ReactNode;
}) {
  const { t } = useT();
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 pt-20 lg:pt-28">
      <div className="essay-col">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">{kicker}</p>
        <h2 id={`${id}-title`} className="essay-h2 mt-3 text-[1.9rem] sm:text-[2.35rem]">
          {title}
        </h2>
        <p className="mt-4 text-[1.1rem] leading-relaxed text-ink-soft">{lede}</p>
        <div className="essay-prose mt-4">
          {paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </div>
      <div className="specimen-col mt-8">{children}</div>
      <div className="essay-col mt-7">
        <aside className="border-l-2 border-ink pl-4 sm:pl-5">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">{t.ui.takeaway}</p>
          <p className="mt-1.5 text-[0.98rem] leading-relaxed text-ink">{takeaway}</p>
        </aside>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Preset picker (shared across labs)                                  */
/* ------------------------------------------------------------------ */

export function PresetPicker() {
  const { t } = useT();
  const preset = useAppState((s) => s.l3.preset);
  return (
    <div className="field">
      <span className="field-label">{t.ui.presets}</span>
      <div className="preset-grid" role="group" aria-label={t.ui.presets}>
        {PRESET_IDS.map((id) => (
          <button key={id} type="button" aria-pressed={preset === id} onClick={() => setLab('l3', { preset: id })}>
            {t.presets[id]}
          </button>
        ))}
      </div>
    </div>
  );
}


/* ------------------------------------------------------------------ */
/* Subtractive before/after contrast (Phase 2)                         */
/* ------------------------------------------------------------------ */

export function ContrastToggle({
  before,
  onToggle,
  label,
}: {
  before: boolean;
  onToggle: () => void;
  label: string;
}) {
  const { t } = useT();
  return (
    <button type="button" data-contrast-toggle aria-pressed={before} onClick={onToggle} className="contrast-toggle">
      <span className="contrast-pill" data-state={before ? 'before' : 'after'} aria-hidden="true">
        {before ? t.ui.contrastBefore : t.ui.contrastAfter}
      </span>
      <span>{label}</span>
    </button>
  );
}

export function ContrastRow({
  before,
  onToggle,
  label,
  note,
}: {
  before: boolean;
  onToggle: () => void;
  label: string;
  note: string;
}) {
  return (
    <div className="contrast-row">
      <ContrastToggle before={before} onToggle={onToggle} label={label} />
      <AnnoLabel>{note}</AnnoLabel>
    </div>
  );
}
