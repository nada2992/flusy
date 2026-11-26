# FLUSY — Personal Finance Made Simple

A bilingual (Arabic / English) personal-finance PWA: expenses and income, budgets, savings goals,
recurring payments and gameya (جمعية), debts (عليا وليا), a month-by-month payoff plan, and a
free "Ask Claude" hand-off to claude.ai.

All data stays in the browser (localStorage). Install it from the browser with "Add to Home Screen".

```bash
npm install
npm run dev      # http://localhost:5173  (add #demo to the URL for sample data)
npm run build    # outputs dist/
```

Every push to `main` builds and deploys to GitHub Pages (`.github/workflows/deploy.yml`).
