import { offersBatchForBoard } from '../public/admission-form.js';
import { cbse } from './curricula/cbse.mjs';
import { cisce } from './curricula/cisce.mjs';
import { nios, westBengal } from './curricula/regional.mjs';

export const syllabusSession = '2026–27';
const numerals = ['VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
function gradeOf(name) {
  const level = name.trim().replace(/^class\s+/i, '').toUpperCase();
  return numerals.includes(level) ? numerals.indexOf(level) + 6 : Number(level);
}

export function syllabusBoards(catalogue, course) {
  const grade = gradeOf(course.class_name);
  return catalogue.filter(board => board.kind === 'board' && offersBatchForBoard(board.name, course)
    && !(board.name === 'ISC' && grade < 11) && !(board.name === 'ICSE' && grade > 10));
}

export function boardReading(course, board, session) {
  const grade = gradeOf(course.class_name);
  if (!Number.isInteger(grade) || grade < 6 || grade > 12 || !/^2026\s*[–—/-]\s*(20)?27$/.test(session)) return {sections:[]};
  const curricula = { CBSE:cbse, ICSE:cisce, ISC:cisce, NIOS:nios, 'West Bengal Board':westBengal };
  const subjects = Object.hasOwn(curricula,board) && curricula[board][grade];
  const sections = subjects && Object.hasOwn(subjects,course.subject) ? subjects[course.subject] : [];
  let note = '';
  if (board === 'NIOS') note = 'NIOS organises its courses by stage. This is the ' +
    (grade <= 8 ? 'Open Basic Education Level C' : grade <= 10 ? 'Secondary' : 'Senior Secondary') + ' course.';
  if ((board === 'ICSE' || board === 'ISC') && grade >= 9) note = 'Council examination ' + (grade % 2 ? '2028' : '2027') + '.';
  if (board === 'West Bengal Board' && (grade === 9 || grade === 10)) note = 'Based on the archived WBBSE course. Revisions for this session have yet to be verified.';
  return {sections, note};
}

// A new academy has a public syllabus library before it schedules its first batch.
export function syllabusLibrary(store, tenant) {
  return store.all(`SELECT c.id AS class_id, s.id AS subject_id, c.name AS class_name, s.name AS subject,
      substr(c.name,7) || ' ' || s.name AS name FROM catalogue c
    JOIN standard_catalogue g ON g.kind='class' AND g.name=c.name
    JOIN catalogue s ON s.tenant=c.tenant AND s.kind='subject'
    JOIN standard_catalogue d ON d.kind='subject' AND d.name=s.name
    WHERE c.tenant=? AND c.kind='class' AND (s.name<>'Science' OR g.sort_order<=10)
    ORDER BY g.sort_order,s.name`,tenant);
}

export function courseParams(course) {
  const params=new URLSearchParams(course.id ? {batch:course.id} : {class:course.class_id,subject:course.subject_id});
  if(course.guide && course.subject_id!==course.batch_subject_id)params.set('subject',course.subject_id);
  return params;
}
