// The "change verification status" form, used by two pages.
import { api } from './api.js';
import { openForm, toast } from './ui.js';

export function openVerifyForm(transaction, onSaved) {
  const options = [['verified', 'Verified'], ['rejected', 'Rejected'], ['pending', 'Pending']]
    .filter(([value]) => value !== transaction.verification_status);
  openForm({
    title: `Verify ${transaction.transaction_code}`,
    submitLabel: 'Save status',
    fields: [
      { name: 'status', label: 'New status', type: 'select', options, required: true, full: true },
      { name: 'remarks', label: 'Remarks', type: 'textarea', full: true, hint: 'Shown publicly in the history. A reason is required when rejecting.', attrs: 'maxlength="500"' },
    ],
    save: async (values) => {
      await api.post(`/verification/${transaction.id}`, values);
      toast('Verification status saved.');
      onSaved();
    },
  });
}
