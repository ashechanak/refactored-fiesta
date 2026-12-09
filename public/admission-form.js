export function offersBatchForBoard(board, batch) {
  const combinedScience = /^CBSE$/i.test(board) && /^(?:Class\s+)?(?:VI|VII|VIII|IX|X|[6-9]|10)$/i.test(batch.class_name);
  return !combinedScience || !/^(?:Physics|Chemistry|Biology)$/i.test(batch.subject);
}

export function offersRequestedSubject(board, course) {
  if (/^(?:Class\s+)?(?:XI|XII|11|12)$/i.test(course.class_name) && /^Science$/i.test(course.subject)) return false;
  return offersBatchForBoard(board,course);
}

export function bindAdmissionForm(form, batches, initialBatch = '', initialSubject = '') {
  const { classId, boardId, sessionId, batchId, subjectId, schoolName, guardian, guardianPhone, consent } = form.elements;
  const subjects = [...subjectId.options].filter(row => row.value).map(row => ({id:row.value,name:row.textContent}));
  sessionId.closest('label').hidden = sessionId.options.length < 2;
  const refreshSubjects = (preferred = subjectId.value) => {
    const hasBatch = Boolean(batchId.value);
    subjectId.disabled = hasBatch;
    subjectId.required = !hasBatch;
    subjectId.closest('label').hidden = hasBatch;
    const level = classId.selectedOptions[0]?.textContent;
    const board = boardId.selectedOptions[0]?.textContent;
    const available = classId.value && boardId.value
      ? subjects.filter(row => offersRequestedSubject(board,{class_name:level,subject:row.name})) : [];
    subjectId.replaceChildren(new Option(available.length ? 'Select subject' : 'Choose class and board first',''),
      ...available.map(row => new Option(row.name,row.id)));
    if (available.some(row => row.id === preferred)) subjectId.value = preferred;
  };
  const refresh = (preferred = batchId.value) => {
    const board = boardId.selectedOptions[0]?.textContent;
    const available = batches.filter(batch => batch.class_id === classId.value && (!sessionId.value || batch.session_id === sessionId.value) && offersBatchForBoard(board, batch));
    batchId.closest('label').hidden = !available.length;
    batchId.replaceChildren(new Option('Request a subject without choosing a batch', ''), ...available.map(batch => new Option(batch.name, batch.id)));
    if (available.some(batch => batch.id === preferred)) batchId.value = preferred;
    refreshSubjects();
  };
  const initialise = () => {
    if (!sessionId.value && sessionId.options.length === 2) sessionId.selectedIndex = 1;
    refresh(initialBatch);
    refreshSubjects(initialSubject);
  };
  for (const control of [classId, boardId, sessionId]) control.addEventListener('change', () => refresh());
  batchId.addEventListener('change', () => refreshSubjects());
  for (const control of [schoolName, guardian, form.elements.name]) control.pattern = '.*\\S.*';
  guardianPhone.pattern = String.raw`(?=(?:\D*\d){7,15}\D*$)\+?[\d\s\(\)\-]+`;
  guardianPhone.title = 'Enter 7 to 15 digits. Spaces, brackets, hyphens and a leading plus are allowed.';
  consent.required = true;
  form.addEventListener('reset', () => queueMicrotask(initialise));
  initialise();
}
