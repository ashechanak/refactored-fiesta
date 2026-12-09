export function offersBatchForBoard(board, batch) {
  const combinedScience = /^CBSE$/i.test(board) && /^(?:Class\s+)?(?:VI|VII|VIII|IX|X|[6-9]|10)$/i.test(batch.class_name);
  return !combinedScience || !/^(?:Physics|Chemistry|Biology)$/i.test(batch.subject);
}

export function bindAdmissionForm(form, batches, initialBatch = '') {
  const { classId, boardId, sessionId, batchId, schoolName, guardian, guardianPhone, consent } = form.elements;
  const refresh = (preferred = batchId.value) => {
    const ready = classId.value && sessionId.value;
    const board = boardId.selectedOptions[0]?.textContent;
    const available = batches.filter(batch => batch.class_id === classId.value && batch.session_id === sessionId.value && offersBatchForBoard(board, batch));
    const prompt = !ready ? 'Choose class and session first' : available.length ? 'Select subject batch' : 'No batch available for this selection';
    batchId.replaceChildren(new Option(prompt, ''), ...available.map(batch => new Option(batch.name, batch.id)));
    if (available.some(batch => batch.id === preferred)) batchId.value = preferred;
  };
  const initialise = () => {
    if (!sessionId.value && sessionId.options.length === 2) sessionId.selectedIndex = 1;
    refresh(initialBatch);
  };
  for (const control of [classId, boardId, sessionId]) control.addEventListener('change', () => refresh());
  for (const control of [schoolName, guardian, form.elements.name]) control.pattern = '.*\\S.*';
  guardianPhone.pattern = String.raw`(?=(?:\D*\d){7,15}\D*$)\+?[\d\s\(\)\-]+`;
  guardianPhone.title = 'Enter 7 to 15 digits. Spaces, brackets, hyphens and a leading plus are allowed.';
  consent.required = true;
  form.addEventListener('reset', () => queueMicrotask(initialise));
  initialise();
}
