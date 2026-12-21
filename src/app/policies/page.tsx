import type { Metadata } from "next";
export const metadata: Metadata = { title: "Privacy and policies" };
export default function PoliciesPage() {
  return <section className="policy-page section-wrap"><div className="eyebrow">BOOKWISE POLICIES</div><h1>Privacy and <em>booking policies.</em></h1>
    <h2>Information we use</h2><p>We use your name, email, optional phone number and booking details to manage your account and appointments. Your booking notes are available to the salon staff who manage your visit. Passwords are stored as hashes. BookWise does not collect card numbers.</p>
    <h2>Bookings and cancellations</h2><p>Your dashboard shows your appointments. The salon’s configured cancellation window applies to customer cancellations. Contact the salon if you need help within that window.</p>
    <h2>Retention and deletion</h2><p>Past appointment and activity records are retained for salon operations. You can request deletion from your account page. The salon reviews the request and can remove account identifiers while retaining appointment records. Contact the salon for questions about retained information.</p>
    <h2>Account security</h2><p>Password reset links expire after 30 minutes and can be used once. We use session cookies to keep you signed in. Sign out on shared devices.</p>
  </section>;
}
