import {escapeText as e,academyContact} from './public-sections.mjs';

export const demoLink = `<a class="btn demo-link" href="/book-a-demo">
  <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 3h3l2 5-2 2q2 4 6 6l2-2 5 2v3q0 2-2 2C11 21 3 13 3 5q0-2 2-2Z"/></svg>Book a Demo</a>`;

const counsellor = '<img class="counsellor" src="/counsellor.webp" width="160" height="160" alt="">';

export function admissionPopup(institute, policy={}) {
  const open=policy.free!==false;
  const contact = academyContact(institute);
  return `<dialog id="admissions-welcome" data-auto="${open}" aria-labelledby="welcome-title" aria-describedby="welcome-help">
    <button class="welcome-close" type="button" aria-label="Close admissions pop-up">×</button>
    <div class="welcome-intro">
      <div><p class="eyebrow">Classes VI–XII · Session 2027–2028</p><h2 id="welcome-title" tabindex="-1" autofocus>New admissions</h2>
        <p id="welcome-help">${open?'Register online or try a class before you decide.':'Contact the academy about enrolment or try a class.'}</p></div>
      ${counsellor}
    </div>
    <div class="welcome-actions">
      <a class="btn ink" href="${open?'/admissions#registration':'/contact'}">${open?'Apply for admission':'Contact admissions'}</a>
      ${demoLink}
    </div>
    <div class="welcome-support"><a href="/request-callback">Request a call back</a>
      ${contact ? '<span>or call '+contact+'</span>' : ''}</div>
    <a class="welcome-resources" href="/free-study-material">Browse free study material →</a>
  </dialog>`;
}

export function visitPage(institute, catalogue, demo, settings={}) {
  const classes = catalogue.filter(c=>c.kind==='class');
  const purpose = demo ? 'Book a demonstration' : 'Request a callback';
  const success = demo ? 'Thank you for choosing Aptilore. Your demo class request has been received successfully. Our team will contact you regarding availability and further details.' : 'Callback requested. The admissions team will call you.';
  const contact = academyContact(institute);
  return `<main class="wrap visit-page" id="main">
    <div class="visit-intro">
      <p class="eyebrow">Aptilore admissions</p>
      <h1>${demo ? 'Book a Demo' : 'Request a call back'}</h1>
      <p>${demo ? 'Tell us which class you’d like to try. Our team will call you to arrange a time.' : 'Ask us about subjects, batches or the admission process.'}</p>
      ${contact ? '<p>Prefer to call us? '+contact+'</p>' : ''}
      ${counsellor}
    </div>
    <form id="enquiry-form" class="form-card" data-visit data-ok="${e(success)}" method="post" action="${demo?'/api/public/demo':'/api/public/enquiries'}">
      <input type="hidden" name="purpose" value="${purpose}">
      ${demo?'<label>Student’s full name<input name="student" required maxlength="150"></label><label>School name<input name="school" required maxlength="150"></label>':''}
      <label>Parent or guardian’s name<input name="name" autocomplete="name" required maxlength="150"></label>
      <label>Phone number<input name="phone" autocomplete="tel" type="tel" maxlength="25" minlength="7" required></label>
      ${demo ? `<label>Student’s class<select name="grade" required><option value="">Select class</option>
        ${classes.map(c=>'<option value="'+e(c.id)+'">'+e(c.name)+'</option>').join('')}</select></label>
        <label>Educational board<select name="boardId" required><option value="">Select board</option>${catalogue.filter(c=>c.kind==='board').map(c=>'<option value="'+e(c.id)+'">'+e(c.name)+'</option>').join('')}</select></label>
        <label>Parent or guardian’s email (optional)<input type="email" name="email" maxlength="180" autocomplete="email"></label>
        ${settings.slots?.length?'<label>Available demo date and time · '+e(institute.timezone)+'<select required name="slot"><option value="">Choose a time</option>'+settings.slots.map(x=>'<option value="'+e(x)+'">'+e(x.replace('T',' '))+'</option>').join('')+'</select></label>':'<p>Suggest a time in '+e(institute.timezone)+'. Availability will be confirmed directly.</p><label>Preferred date (optional)<input type="date" name="day"></label><label>Preferred time (optional)<input type="time" name="hour"></label>'}
        ${settings.modes?.length?'<label>Learning mode<select name="mode" required>'+settings.modes.map(x=>'<option>'+e(x)+'</option>').join('')+'</select></label>':''}
        <label>Subject of interest<input name="subject" maxlength="100" required placeholder="e.g. Mathematics"></label>` : ''}
      <label>${demo ? 'Additional academic requirements' : 'How can we help?'} (optional)
        <input name="message" maxlength="400" placeholder="${demo ? 'e.g. Saturday after 4 pm' : 'e.g. Class VIII course options'}"></label>
      <label hidden>Website<input name="website" tabindex="-1" autocomplete="off"></label>
      <label class="consent"><input type="checkbox" name="consent" required> I agree to be contacted about this request.</label>
      <noscript>Enable JavaScript to send your request.</noscript>
      <button class="btn demo-link" type="submit" disabled>${demo ? 'Request My Demo Class' : 'Request a call back'}</button>
      <p role="status" tabindex="-1"></p>
    </form>
  </main>`;
}
