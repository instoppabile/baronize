'use client';

import { useLanguage } from './LocaleProvider';
import { useState } from 'react';
import { copyIconPath } from '../lib/site';

export default function CopyLinkButton({ value, label }: { value: string; label?: string }) {
  const { t } = useLanguage();
  const buttonLabel = label ?? t('Copia link YouTube', 'Copy YouTube link');
  const [copied, setCopied] = useState('');
  const success = copied === value;

  async function copy(button: HTMLButtonElement) {
    if (!value) return;
    setCopied('');
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(value);
      setCopied(value);
    } catch {
      const field = document.createElement('textarea');
      field.value = value;
      field.readOnly = true;
      field.className = 'copy-link-status';
      document.body.appendChild(field);
      let didCopy = false;
      try {
        field.select();
        didCopy = document.execCommand('copy');
      } catch {
        // The browser may block both clipboard APIs.
      } finally {
        field.remove();
        button.focus();
      }
      if (didCopy) setCopied(value);
      else window.prompt(t('Copia il link YouTube', 'Copy the YouTube link'), value);
    }
  }

  return <>
    <button className="copy-link-button" type="button" onClick={event => void copy(event.currentTarget)} aria-label={buttonLabel} title={buttonLabel}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={success ? 'm5 12 4 4L19 6' : copyIconPath}/>
      </svg>
    </button>
    <span className="copy-link-status" role="status">{success ? t('Link copiato', 'Link copied') : ''}</span>
  </>;
}
