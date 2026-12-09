// Plain-language notice. Items in [square brackets] must be completed by the school before launch.
export default function PrivacyNotice() {
  return (
    <article className="stack prose">
      <h1>Privacy notice</h1>
      <p>This notice explains what CampusVoice collects, who can see it, and what anonymity does and does not mean.</p>

      <h2>What we collect</h2>
      <ul>
        <li>For signed-in accounts: your name, school email address and student ID.</li>
        <li>For each report or suggestion: the title, description, category, location and privacy choice you select.</li>
        <li>Status updates, staff notes, notifications, and a log of staff actions.</li>
      </ul>

      <h2>Identified reports</h2>
      <p>An identified report is linked to your account. Administrators can see your name and student ID on it. Maintenance staff assigned to the report cannot see who submitted it.</p>

      <h2>Anonymous reports</h2>
      <p>
        An anonymous report is not linked to your account in the report record. Staff who review reports cannot see who submitted it.
      </p>
      <p>
        Anonymous does not mean untraceable. The hosting and database providers keep security and system logs that may record that a request was made. The school may also be required by law to disclose information. Do not include details in a report that would identify you if you need complete privacy.
      </p>

      <h2>Your tracking code</h2>
      <p>An anonymous report gives you a tracking code once. Anyone with the code can see the report's status and public updates. Keep it private and do not share it.</p>

      <h2>Use of AI</h2>
      <p>
        Some report text is sent to an AI service to suggest a category and priority, and suggestions about improvements are grouped into themes. Before sending, emails, links, ID numbers and phone numbers are removed. Personal names may not be removed, so do not include names in your report. Staff review every AI suggestion, and AI never changes a report on its own.
      </p>

      <h2>Emergencies</h2>
      <p>CampusVoice is not an emergency service. If someone is in danger, contact school authorities or emergency services directly.</p>

      <h2>How long we keep information</h2>
      <p>[The school to confirm retention periods for reports, notifications, and audit logs.]</p>

      <h2>Your rights</h2>
      <p>You can ask to see or correct the information held about you. Contact [school data protection contact, email address].</p>

      <h2>Who runs CampusVoice</h2>
      <p>[School name and address.]</p>
    </article>
  );
}
