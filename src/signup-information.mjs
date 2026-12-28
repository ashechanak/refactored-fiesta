export const signupInformation = new Map([
  ['/admissions/privacy', {
    title: 'Admissions privacy',
    description: 'How the academy uses application details, what optional Google and Facebook sign-up shares, and how families can request changes or deletion.',
    content: `<h2>Applying for a place</h2>
      <p>You can <a href="/admissions#registration">apply directly</a> without connecting a social account. A parent or authorised adult should review the information before submitting a child’s details.</p>
      <p>We use the student’s name, school, class, board, subject choices, any optional email or notes, and the parent’s name and phone number to review the application, contact the family and arrange enrolment. A student can choose a sign-in email and password. We store a salted password hash for sign-in, never a readable password. Approval does not enrol a student or generate fees. Keep the application reference private. Anyone with it can check the application stage.</p>
      <h2>Optional Google or Facebook sign-up</h2>
      <p>If you choose this option, the provider handles sign-in and shares basic profile information. We use your display name to show which account is connected and an account identifier to recognise you when you return. We do not ask for your provider password or send your admission form to the provider.</p>
      <p>A temporary cookie connects your browser to the sign-up process. You have 10 minutes to return from the provider. Once connected, the session lasts up to 20 minutes. We hold your display name temporarily in memory. We do not save provider access tokens in the admissions database.</p>
      <p>When you submit, we store the provider’s name and a one-way hash of the account identifier with your application. This lets you check your latest application stage using the same account. It does not give access to a student, parent or staff dashboard.</p>
      <h2>Storage and requests</h2>
      <p>The academy uses Railway to host the service. Authorised staff review applications and enquiries. Submitted records and account links can remain after the sign-up session expires. Older copies may remain in backups until they expire.</p>
      <p>For access or corrections, <a href="/contact#enquiry-form">contact the academy</a>. We use your name, reply email and message to handle the enquiry. You can also <a href="/admissions/data-deletion">request deletion of sign-up data</a>.</p>`,
  }],
  ['/admissions/data-deletion', {
    title: 'Remove your sign-up data',
    description: 'How to disconnect a session and request removal of a Google or Facebook account link from an admission application.',
    content: `<h2>End a current session</h2>
      <p>If your account is still connected on the <a href="/admissions#registration">application page</a>, select <strong>Disconnect and use the regular form</strong>. This ends the current session. Links on submitted applications remain until removed.</p>
      <h2>Request removal of saved data</h2>
      <ol>
        <li><p>Open <a href="/contact#enquiry-form">Contact the academy</a> and choose <strong>General enquiry</strong>. Enter your name and an email address where we can reply.</p></li>
        <li><p>Write “Please remove my Google sign-up data” or “Please remove my Facebook sign-up data”. Mention if you also want us to review deletion of an application. Parents may request help for their child.</p></li>
        <li><p>Confirm permission to contact you and select <strong>Send enquiry</strong>. Keep passwords, verification codes, private application references and identity documents out of the message.</p></li>
      </ol>
      <p>The academy needs to verify the request before changing saved data. Removing a sign-up link stops status checks through that account for the affected application. The application, private reference and any enrolment records are separate.</p>
      <p><a href="/admissions/privacy">Read about admissions privacy</a></p>`,
  }],
]);

export function informationPage(info) {
  return `<main id="main" class="wrap reading"><a href="/admissions">Back to admissions</a>
    <h1>${info.title}</h1>${info.content}</main>`;
}
