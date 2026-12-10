import { useRef } from 'react';
import { Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { NumberField, SelectField, TextField } from './Fields.jsx';
import { LIMITS } from './forecast.js';
import { itemName } from './i18n.js';

const FREQUENCIES = ['weekly', 'every4weeks', 'once'];

export default function Ledger({ dialogRef, input, setInput, conservative, onReset, t }) {
  const nextId = useRef(0);

  function setAmount(field, value) {
    setInput(previous => ({ ...previous, [field]: value }));
  }

  function editItem(collection, id, field, value) {
    const changes = field === 'name' ? { name: value, nameKey: undefined } : { [field]: value };
    setInput(previous => ({
      ...previous,
      [collection]: previous[collection].map(item => item.id === id ? { ...item, ...changes } : item),
    }));
  }

  function addItem(collection, defaults) {
    const item = { id: `item-${nextId.current++}`, ...defaults };
    setInput(previous => ({ ...previous, [collection]: [...previous[collection], item] }));
  }

  function removeItem(collection, id) {
    setInput(previous => ({
      ...previous,
      [collection]: previous[collection].filter(item => item.id !== id),
    }));
  }

  function handleBackdrop(event) {
    if (event.currentTarget !== event.target) return;
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
      dialogRef.current.close();
    }
  }

  return (
    <dialog className="ledger" ref={dialogRef} aria-labelledby="ledger-title" onClick={handleBackdrop}>
      <div className="drawer">
        <header className="drawer-header">
          <div>
            <h2 id="ledger-title">{t('ledger')}</h2>
            <p>{t('ledgerUpdate')}</p>
          </div>
          <button type="button" autoFocus className="icon-button" aria-label={t('closeLedger')} onClick={() => dialogRef.current.close()}><X size={20} /></button>
        </header>
        <div className="drawer-content">
          <section aria-labelledby="cash-title" className="ledger-section">
            <h3 id="cash-title">{t('balances')}</h3>
            <div className="ledger-balance">
              <NumberField label={t('cash')} unit={t('currencyUnit')} limits={LIMITS.cash} value={input.cash} onChange={value => setAmount('cash', value)} />
              <NumberField label={t('safety')} unit={t('currencyUnit')} limits={LIMITS.money} value={input.safety} onChange={value => setAmount('safety', value)} />
            </div>
          </section>
          <section aria-labelledby="expenses-title" className="ledger-section">
            <div className="ledger-section-header">
              <h3 id="expenses-title">{t('expenses')}</h3>
              <button type="button" className="text-button" onClick={() => addItem('expenses', { name: '', amount: 0, frequency: 'weekly', firstWeek: 1 })}><Plus size={16} /> {t('addExpense')}</button>
            </div>
            {input.expenses.length === 0 && <p className="empty-copy">{t('noExpenses')}</p>}
            {input.expenses.map((expense, index) => {
              const name = itemName(expense, t);
              return (
                <div key={expense.id} role="group" aria-label={name || t('expenseRow', { number: index + 1 })} className="ledger-item">
                  <div className="ledger-item-fields">
                    <TextField label={t('expenseName')} value={name} onChange={value => editItem('expenses', expense.id, 'name', value)} />
                    <NumberField label={t('amount')} unit={t('currencyUnit')} limits={LIMITS.money} value={expense.amount} onChange={value => editItem('expenses', expense.id, 'amount', value)} />
                    <SelectField label={t('frequency')} value={expense.frequency} options={FREQUENCIES.map(id => [id, t(id)])} onChange={value => editItem('expenses', expense.id, 'frequency', value)} />
                    <NumberField label={t('firstExpenseWeek')} unit={t('weekUnit')} limits={LIMITS.week} value={expense.firstWeek} onChange={value => editItem('expenses', expense.id, 'firstWeek', value)} />
                  </div>
                  <button type="button" className="icon-button delete-button" aria-label={t('deleteExpense', { name: name || index + 1 })} onClick={() => removeItem('expenses', expense.id)}><Trash2 size={16} /></button>
                </div>
              );
            })}
          </section>
          <section aria-labelledby="receivables-title" className="ledger-section">
            <div className="ledger-section-header">
              <h3 id="receivables-title">{t('receivables')} <span>{input.receivables.length}/4</span></h3>
              <button type="button" className="text-button" disabled={input.receivables.length >= 4} onClick={() => addItem('receivables', { name: '', amount: 0, arrivalWeek: 4 })}><Plus size={16} /> {t('addReceipt')}</button>
            </div>
            {conservative && <p className="empty-copy">{t('delayedReceipts')}</p>}
            {input.receivables.length === 0 && <p className="empty-copy">{t('noReceipts')}</p>}
            {input.receivables.map((receipt, index) => {
              const name = itemName(receipt, t);
              return (
                <div key={receipt.id} role="group" aria-label={name || t('receiptRow', { number: index + 1 })} className="ledger-item">
                  <div className="ledger-item-fields receipt-fields">
                    <TextField label={t('customer')} value={name} onChange={value => editItem('receivables', receipt.id, 'name', value)} />
                    <NumberField label={t('receiptAmount')} unit={t('currencyUnit')} limits={LIMITS.money} value={receipt.amount} onChange={value => editItem('receivables', receipt.id, 'amount', value)} />
                    <NumberField label={t('receiptWeek')} unit={t('weekUnit')} limits={LIMITS.week} value={receipt.arrivalWeek} onChange={value => editItem('receivables', receipt.id, 'arrivalWeek', value)} />
                  </div>
                  <button type="button" className="icon-button delete-button" aria-label={t('deleteReceipt', { name: name || index + 1 })} onClick={() => removeItem('receivables', receipt.id)}><Trash2 size={16} /></button>
                </div>
              );
            })}
          </section>
        </div>
        <footer className="drawer-footer">
          <button type="button" className="secondary-button" onClick={onReset}><RotateCcw size={16} /> {t('resetSample')}</button>
          <button type="button" className="primary-button" onClick={() => dialogRef.current.close()}>{t('done')}</button>
        </footer>
      </div>
    </dialog>
  );
}
