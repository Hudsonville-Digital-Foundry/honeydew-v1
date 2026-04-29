import { redirectIfAuthenticated } from "@/lib/redirect-if-authenticated";
import ForgotPasswordForm from "./forgot-password-form";

export default async function ForgotPasswordPage() {
  await redirectIfAuthenticated();
  return <ForgotPasswordForm />;
}
