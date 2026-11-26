import { useMemo } from 'react';
import { ExternalLink, MessageCircle } from 'lucide-react';
import { useStore } from '../lib/store';
import { claudeLink, copyClaudePrompt } from '../lib/handoff';

/**
 * Free path to Claude: a link that opens claude.ai with the question and the finance summary
 * already in the message box. The same tap also copies it, as a fallback for browsers or
 * app versions that don't prefill.
 */
export function AskClaudeLink({ question, variant = 'button' }: { question?: string; variant?: 'button' | 'banner' }) {
  const { data, t, toast } = useStore();
  const link = useMemo(() => claudeLink(data, question), [data, question]);
  const onClick = () => {
    const copied = copyClaudePrompt(data, question);
    toast(link.prefilled ? t('c.prefilled') : copied ? t('c.copied') : t('c.copyFailed'));
  };
  if (variant === 'banner') {
    return (
      <a className="ask-banner claude" href={link.href} target="_blank" rel="noopener noreferrer" onClick={onClick}>
        <MessageCircle size={18} /><span>{t('c.askPlan')}</span><ExternalLink size={14} className="ext" />
      </a>
    );
  }
  return (
    <a className="btn claude" href={link.href} target="_blank" rel="noopener noreferrer" onClick={onClick}>
      <MessageCircle size={17} />{t('c.claudeBtn')}<ExternalLink size={14} className="ext" />
    </a>
  );
}
