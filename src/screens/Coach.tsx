import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { useStore } from '../lib/store';
import { PageHeader } from '../components/UI';
import { AskClaudeLink } from '../components/AskClaude';

/** "Ask Claude": write a question (or pick one), then copy it with your finance summary and open claude.ai. */
export default function Coach({ back, initialPrompt }: { back: () => void; initialPrompt?: string }) {
  const { data, t } = useStore();
  // nothing recorded yet → Claude would get an empty summary
  const noData = !data.transactions.some(x => x.type === 'income') && data.debts.length === 0 && !data.plan.salary;
  const [question, setQuestion] = useState(initialPrompt || '');
  const suggestions = (['c.s1', 'c.s2', 'c.s3', 'c.s4'] as const).map(k => t(k));

  return (
    <>
      <PageHeader title={t('c.title')} back={back} />

      <section className="card claude-card">
        <div className="claude-badge"><MessageCircle size={22} /></div>
        <h3>{t('c.claudeTitle')}</h3>
        <p>{t('c.claudeBody')}</p>

        <label className="field">
          <span className="field-label">{t('c.yourQuestion')}</span>
          <textarea className="question" rows={3} value={question} onChange={e => setQuestion(e.target.value)} placeholder={t('c.questionPh')} />
        </label>
        <div className="suggestions">
          {suggestions.map(s => (
            <button key={s} type="button" className={question === s ? 'active' : ''} onClick={() => setQuestion(s)}>{s}</button>
          ))}
        </div>

        {noData && <div className="alert warn" style={{ marginBottom: 10 }}><span>{t('c.noData')}</span></div>}
        <AskClaudeLink question={question} />
      </section>

      <section className="card steps">
        <ol>
          <li>{t('c.step1')}</li>
          <li>{t('c.step2')}</li>
          <li>{t('c.step3')}</li>
        </ol>
      </section>
      <p className="note">{t('c.claudeNote')} {t('c.hint')}</p>
    </>
  );
}
