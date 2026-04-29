import ResetPasswordForm from "./reset-password-form";

// Note: no redirectIfAuthenticated here — the reset-password flow needs to
// run for users who may already have a session (e.g. opened the link in the
// same browser they were last signed in on).
export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
