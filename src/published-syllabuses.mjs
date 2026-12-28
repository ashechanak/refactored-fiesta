import { syllabusBudget } from './syllabus-import.mjs';
import { randomUUID } from 'node:crypto';
import {requested,recordEnrolment} from './registration.mjs';
import { audit, localDate } from './core.mjs';
import { check, str, syllabusText } from './validation.mjs';
import { boardReading, courseParams, syllabusBoards, syllabusSession } from './syllabuses.mjs';

export function syllabusForCourse(store, tenant, course, catalogue, params) {
  check(course, 'This class is unavailable.', 404);
  const boards = syllabusBoards(catalogue, course);
  const board = params.has('board') ? boards.find(b => b.id === params.get('board')) : boards[0];
  check(board || !params.has('board'), 'This board is unavailable for this class and subject.', 404);
  const session = course.id ? catalogue.find(c => c.kind === 'session' && c.id === course.session_id)?.name || '' : syllabusSession;
  const publications = board && course.id ? store.all('SELECT id,state_name FROM public_syllabuses WHERE tenant=? AND batch_id=? AND board_id=? AND subject_id=? ORDER BY state_name', tenant,course.id,board.id,course.subject_id) : [];
  const choice = params.has('edition') ? publications.find(p => p.id === params.get('edition')) : publications[0];
  check(choice || !params.has('edition'), 'This syllabus edition is unavailable.', 404);
  const publication = choice && store.one('SELECT p.state_name,p.content,p.id,d.format FROM public_syllabuses p LEFT JOIN syllabus_documents d ON (d.tenant,d.publication_id)=(p.tenant,p.id) WHERE p.tenant=? AND p.id=?', tenant, choice.id);
  const query = courseParams(course);
  if (board) query.set('board',board.id);
  if (publication?.state_name) query.set('edition',publication.id);
  const reading = boardReading(course, board?.name, session);
  return { course, boards, board, session, publications, publication, reading, path:'/syllabus?' + query };
}

// Called inside the publication transaction. Fill blanks only, never relabel an existing class.
function publicationBatch(store,actor,input) {
  const t=actor.tenant,id=str(input.batchId,'Batch');
  const batch=store.one('SELECT * FROM batches WHERE tenant=? AND id=?',t,id);
  check(batch?.active && (!batch.ends_on||batch.ends_on>=localDate(store,actor)),'Choose an active or upcoming batch.');
  const level=batch.class_id||input.classId,subject=input.subjectId??batch.subject_id;
  check(level && subject,'Choose a class and subject.');
  check(!input.classId||input.classId===level,'The class differs from this batch. Reopen the form.',409);
  check(!batch.board_id||batch.board_id===input.boardId,'Choose the board assigned to this batch.');
  const course=store.one(`SELECT c.name AS class_name,s.name AS subject,s.id AS subject_id FROM catalogue c
    JOIN catalogue s ON s.tenant=c.tenant AND s.kind='subject' AND s.id=?
    WHERE c.tenant=? AND c.kind='class' AND c.id=?`,str(subject,'Subject'),t,str(level,'Class'));
  check(course,'Choose a valid class and subject.');
  requested(store,t,{subjectId:subject},level,input.boardId,null,{multiple:true});
  if(batch.class_id && batch.subject_id)return course;
  const enrolledSubject=batch.subject_id||subject;
  requested(store,t,{subjectId:enrolledSubject},level,batch.board_id,null,{multiple:true});
  const roster=store.all(`SELECT s.id,s.class_id,s.board_id,e.ends_on FROM students s
    JOIN enrolments e ON (s.tenant,s.id)=(e.tenant,e.student_id)
    WHERE e.tenant=? AND e.batch_id=?`,t,id);
  for(const student of roster){
    check(!student.class_id||student.class_id===level,'The class conflicts with an enrolled student.',409);
    if(student.ends_on)continue;
    requested(store,t,{subjectId:enrolledSubject},level,student.board_id,null,{multiple:true});
    if(!batch.subject_id){
      const request=store.one('SELECT status FROM subject_requests WHERE tenant=? AND student_id=? AND subject_id=?',t,student.id,subject);
      check(!['Rejected','Withdrawn','Completed'].includes(request?.status),'Review the student’s subject decision before publishing.',409);
      recordEnrolment(store,actor,student.id,{...batch,name:batch.name||course.subject,subject_id:subject});
    }
    if(!student.class_id)store.run('UPDATE students SET class_id=? WHERE tenant=? AND id=?',level,t,student.id);
  }
  store.run('UPDATE batches SET class_id=?,subject_id=? WHERE tenant=? AND id=?',level,enrolledSubject,t,id);
  audit(store,actor,'updated','batch',id,'Completed class and subject during syllabus publication');
  return course;
}

export function savePublication(store, actor, input, id, document) {
  check(actor.role === 'owner', 'Only an educator account can publish a syllabus.', 403);
  const content = syllabusText(input.content);
  return store.transaction(() => {
    if (input.batchIds === undefined) return saveEdition(store,actor,input,id,document,content);
    check(!id && input.batchId === undefined && Array.isArray(input.batchIds) && input.batchIds.length,
      'Select one or more batches for a new syllabus.');
    const batches=input.batchIds.map(value=>str(value,'Batch'));
    check(new Set(batches).size===batches.length,'Choose each batch only once.');
    check(input.classId && input.subjectId,'Choose a class and subject for all batches.');
    // Each edition owns its attachment, so account for the total size of the write.
    check((Buffer.byteLength(content)+(document?.bytes.length||0))*batches.length<=syllabusBudget(),
      'This upload is too large for this many batches. Choose fewer batches and retry.',413);
    const ids=batches.map(batchId=>saveEdition(store,actor,{...input,batchId},null,document,content).id);
    return {id:ids[0],ids};
  });
}

// The caller owns the transaction, including any changes to incomplete batches.
function saveEdition(store,actor,input,id,document,content) {
  const t=actor.tenant;
  const previous=id && store.one(`SELECT p.batch_id,p.board_id,p.state_name,p.subject_id,b.class_id FROM public_syllabuses p
    JOIN batches b ON (b.tenant,b.id)=(p.tenant,p.batch_id) WHERE p.tenant=? AND p.id=?`,t,id);
  check(!id||previous,'Publication unavailable.',404);
  const batchId=str(input.batchId??previous?.batch_id,'Batch');
  const boardId=str(input.boardId??previous?.board_id,'Board');
  const subjectId=input.subjectId??previous?.subject_id;
  const board=store.one("SELECT id,name,kind FROM catalogue WHERE tenant=? AND id=? AND kind='board'",t,boardId);
  check(board,'Choose a board.');
  const state=board.name==='Other state boards'?str(input.stateName??previous?.state_name,'State board name',{max:100}):'';
  if(previous && batchId===previous.batch_id && boardId===previous.board_id && state===previous.state_name
      && subjectId===previous.subject_id && (input.classId===undefined || input.classId===previous.class_id)){
    store.run('UPDATE public_syllabuses SET content=? WHERE tenant=? AND id=?',content,t,id);
  }else{
    const course=publicationBatch(store,actor,{...input,batchId,boardId,subjectId});
    check(syllabusBoards([board],course).length,'Choose a board offered for the selected class and subject.');
    const existing=store.one('SELECT id,content FROM public_syllabuses WHERE tenant=? AND batch_id=? AND subject_id=? AND board_id=? AND state_name=?',t,batchId,course.subject_id,board.id,state);
    if(!id && existing?.content===content && !document && !input.batchIds)return {id:existing.id};
    check(!existing||existing.id===id,'A syllabus already exists for this subject and board. Edit the existing publication.',409);
    if(previous){
      store.run('UPDATE public_syllabuses SET batch_id=?,board_id=?,state_name=?,subject_id=?,content=? WHERE tenant=? AND id=?',batchId,boardId,state,course.subject_id,content,t,id);
    }else{
      id=randomUUID();
      store.run('INSERT INTO public_syllabuses(tenant,id,batch_id,board_id,state_name,content,subject_id) VALUES (?,?,?,?,?,?,?)',t,id,batchId,board.id,state,content,course.subject_id);
    }
  }
  if(document){
    store.run(`INSERT INTO syllabus_documents(tenant,publication_id,filename,format,content) VALUES (?,?,?,?,?)
      ON CONFLICT(tenant,publication_id) DO UPDATE SET
      filename=excluded.filename,format=excluded.format,content=excluded.content`,
      t,id,document.filename,document.format,document.bytes);
  }
  audit(store,actor,'published','syllabus',id,'Published public course syllabus');
  return { id };
}

export function withdrawPublication(store, actor, id) {
  check(actor.role === 'owner','Only an educator account can withdraw a syllabus.',403);
  return store.transaction(() => {
    check(store.run('DELETE FROM public_syllabuses WHERE tenant=? AND id=?',actor.tenant,id).changes,'Publication unavailable.',404);
    audit(store,actor,'withdrawn','syllabus',id,'Withdrew public course syllabus');
    return {ok:true};
  });
}
