import Link from 'next/link';
import { Logo } from './Logo';
import css from './ui.module.css';

export function Wordmark({ href }: { href?: string }) {
  const inside = <><Logo /><span>symaptic</span></>;
  return href ? <Link href={href} aria-label="Symaptic home" className={css.wordmark}>{inside}</Link> : <span className={css.wordmark}>{inside}</span>;
}
