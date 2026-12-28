import { randomUUID } from 'node:crypto';
import { audit } from './core.mjs';
import { check, str } from './validation.mjs';
import { boardReading, courseParams, syllabusBoards, syllabusSession } from './syllabuses.mjs';

export function syllabusForCourse(store, tenant, course, catalogue, params) {
  check(course, 'This class is unavailable.', 404);
  const boards = syllabusBoards(catalogue, course);
  const board = params.has('board') ? boards.find(b => b.id === params.get('board')) : boards[0];
  check(board || !params.has('board'), 'This board is unavailable for this class and subject.', 404);
  const session = course.id ? catalogue.find(c => c.kind === 'session' && c.id === course.session_id)?.name || '' : syllabusSession;
  const publications = board && course.id ? store.all('SELECT id,state_name FROM public_syllabuses WHERE tenant=? AND batch_id=? AND board_id=? ORDER BY state_name', tenant,course.id,board.id) : [];
  const choice = params.has('edition') ? publications.find(p => p.id === params.get('edition')) : publications[0];
  check(choice || !params.has('edition'), 'This syllabus edition is unavailable.', 404);
  const publication = choice && store.one('SELECT state_name,content,id FROM public_syllabuses WHERE tenant=? AND id=?', tenant, choice.id);
  const query = courseParams(course);
  if (board) query.set('board',board.id);
  if (publication?.state_name) query.set('edition',publication.id);
  const reading = boardReading(course, board?.name, session);
  return { course, boards, board, session, publications, publication, reading, path:'/syllabus?' + query };
}

export function savePublication(store, actor, input, id) {
  check(actor.role === 'owner', 'Only an educator account can publish a syllabus.', 403);
  const content = str(input.content, 'Full syllabus', {max:30000});
  return store.transaction(() => {
    if (id) {
      check(store.run('UPDATE public_syllabuses SET content=? WHERE tenant=? AND id=?',content,actor.tenant,id).changes, 'Publication unavailable.',404);
    } else {
      const batch = store.one(`SELECT c.name AS class_name,s.name AS subject FROM batches b
        JOIN catalogue c ON (c.tenant,c.id)=(b.tenant,b.class_id)
        JOIN catalogue s ON (s.tenant,s.id)=(b.tenant,b.subject_id) WHERE b.tenant=? AND b.id=?`,actor.tenant,str(input.batchId,'Batch'));
      const board = store.one("SELECT id,name,kind FROM catalogue WHERE tenant=? AND id=? AND kind='board'",actor.tenant,str(input.boardId,'Board'));
      check(batch && board && syllabusBoards([board],batch).length,'Choose a board offered for the selected batch.');
      const state = board.name === 'Other state boards' ? str(input.stateName,'State board name',{max:100}) : '';
      const existing = store.one('SELECT id,content FROM public_syllabuses WHERE tenant=? AND batch_id=? AND board_id=? AND state_name=?',actor.tenant,input.batchId,board.id,state);
      if (existing?.content === content) return { id:existing.id };
      check(!existing,'A syllabus has already been published for this selection. Edit the existing publication.',409);
      id = randomUUID();
      store.run('INSERT INTO public_syllabuses(tenant,id,batch_id,board_id,state_name,content) VALUES (?,?,?,?,?,?)',actor.tenant,id,input.batchId,board.id,state,content);
    }
    audit(store,actor,'published','syllabus',id,'Published public course syllabus');
    return { id };
  });
}

export function withdrawPublication(store, actor, id) {
  check(actor.role === 'owner','Only an educator account can withdraw a syllabus.',403);
  return store.transaction(() => {
    check(store.run('DELETE FROM public_syllabuses WHERE tenant=? AND id=?',actor.tenant,id).changes,'Publication unavailable.',404);
    audit(store,actor,'withdrawn','syllabus',id,'Withdrew public course syllabus');
    return {ok:true};
  });
}
